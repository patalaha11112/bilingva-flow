import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { reviewEssay, saveReview, type EssayReviewResult, type PendingReview } from '@/lib/server/essay-review'
import { LIMITS, isAppAdmin, sanitizePromptText } from '@/lib/server/access'
import { EssayBody, parseBody } from '@/lib/server/validation'
import { localDate, markActivity } from '@/lib/server/activity'
import { getCurrentSet } from '@/lib/server/sentences'
import { ESSAY_MIN_WORDS } from '@/lib/daily-goals'
import { getGender } from '@/lib/server/persona'

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length
}

// AI generation takes 10–25 s; allow for a slow primary model plus the fallback
export const maxDuration = 120

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    // Admin client only for writes to tables users can read but not write (scores, activity)
    const supabaseAdmin = createAdminClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const parsed = await parseBody(request, EssayBody)
    if (parsed.error) return parsed.error
    const { content, topic, language, level, interface_language, is_bonus, tz } = parsed.data

    if (countWords(content) < ESSAY_MIN_WORDS) {
      return NextResponse.json({ error: 'Essay is too short', code: 'too_short' }, { status: 400 })
    }

    const admin = await isAppAdmin(user.id)
    if (!admin) {
      if (content.length > LIMITS.essayMaxChars) {
        return NextResponse.json({ error: 'Essay is too long', code: 'too_long' }, { status: 413 })
      }
      // "Today" is the learner's own day, as everywhere else in the app
      const today = localDate(tz)
      const { data: recent } = await supabase
        .from('user_essays')
        .select('created_at')
        .eq('user_id', user.id)
        .gte('created_at', new Date(Date.now() - 36 * 3_600_000).toISOString())
      const essaysToday = (recent ?? []).filter((e) => localDate(tz, new Date(e.created_at)) === today).length
      if (essaysToday >= LIMITS.essaysPerDay) {
        return NextResponse.json({ error: 'Daily essay limit reached', code: 'limit_reached' }, { status: 429 })
      }
    }
    // The set's assigned words: the review must not suggest swapping them out
    const set = await getCurrentSet(supabase, user.id, language, interface_language).catch(() => null)
    const assignedWords = ((is_bonus && set ? await bonusWords(supabase, set.id) : null) ?? set?.essay_words ?? [])
      .map((w) => sanitizePromptText(w.text, 40))
      .filter(Boolean)

    const pending: PendingReview = { level, interface_language, assigned: assignedWords, gender: await getGender(supabase, user.id) }

    // Saved before the review: the learner's text is never lost to an AI failure
    const { data: essay, error: essayError } = await supabaseAdmin
      .from('user_essays')
      .insert({
        user_id: user.id,
        language,
        topic,
        content,
        word_count: countWords(content),
        ai_details: { pending },
        is_bonus: is_bonus ?? false,
      })
      .select('id, word_count')
      .single()

    if (essayError) {
      console.error('Essay insert error:', essayError)
      return NextResponse.json({ error: 'Failed to save essay', code: essayError.code }, { status: 500 })
    }

    // The essay is written, so today's ring counts it even if the review comes later (bonus essays don't count)
    if (!is_bonus) await markActivity(user.id, language, tz, { essayDone: true })

    let review: EssayReviewResult | null = null
    try {
      review = await reviewEssay({ language, topic, content, ...pending })
      if (!(await saveReview(essay.id, review))) review = null
    } catch (err) {
      console.error('[essay] AI error:', err)
    }

    // No review yet: it is retried when the essay page is opened again
    if (!review) return NextResponse.json({ pending: true, word_count: essay.word_count })

    return NextResponse.json({
      score: review.score,
      feedback: review.feedback,
      improvements: review.improvements,
      alternatives: review.alternatives,
      fun_fact: review.fun_fact,
      word_count: essay.word_count,
    })
  } catch (err) {
    console.error('Essay route error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}

/** The extra essay's own words (null before migration 20261202150000_bonus_essay) */
async function bonusWords(supabase: Awaited<ReturnType<typeof createClient>>, setId: string) {
  const { data, error } = await supabase.from('sentence_sets').select('bonus_essay').eq('id', setId).maybeSingle()
  if (error) return null
  return (data?.bonus_essay as { words?: { text: string; translation: string }[] } | null)?.words ?? null
}
