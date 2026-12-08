import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getMessages } from '@/locales'
import { localDate } from '@/lib/server/activity'
import { TopicQuery, parseQuery } from '@/lib/server/validation'
import { getCurrentSet, loadSetSentences } from '@/lib/server/sentences'
import { AI_MODELS, generateJson } from '@/lib/server/ai'
import { ESSAY_TOPIC_SCHEMA, bonusEssayTopicPrompt, essayTopicPrompt } from '@/lib/server/prompts'
import { getLearnerProfile } from '@/lib/server/learner-profile'
import { retryPendingReview } from '@/lib/server/essay-review'
import { getFocusHints } from '@/lib/server/reports'
import { storedGoalPlan, stepByTitle } from '@/lib/server/goal-plan'
import { LIMITS, sanitizePromptText } from '@/lib/server/access'
import type { InterfaceLang, LearningLang, Level } from '@/types/database'

// A waiting essay review plus a new assignment can take two AI calls
export const maxDuration = 120

type Word = { text: string; translation: string }

/** Essay assignment for the current sentence set: a topic and words from its sentences */
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const parsed = parseQuery(request.nextUrl.searchParams, TopicQuery)
    if (parsed.error) return parsed.error
    const { language, interface_lang: uiLang, tz, bonus } = parsed.data

    const today = localDate(tz)
    const [{ data: todayActivity }, { data: recentEssays }] = await Promise.all([
      supabase
        .from('user_daily_activity')
        .select('essay_done')
        .eq('user_id', user.id)
        .eq('language', language)
        .eq('date', today)
        .maybeSingle(),
      // Today's essays with their review, to look at again (newest first)
      supabase
        .from('user_essays')
        .select('id, topic, content, word_count, ai_score, ai_feedback, ai_details, is_bonus, created_at')
        .eq('user_id', user.id)
        .eq('language', language)
        .gte('created_at', new Date(Date.now() - 36 * 3_600_000).toISOString())
        .order('created_at', { ascending: false })
        .limit(LIMITS.essaysPerDay),
    ])
    const ownToday = (recentEssays ?? []).filter((e) => localDate(tz, new Date(e.created_at)) === today)

    // A review that failed earlier is tried again now (one per visit; not while a new assignment is being written)
    const waiting = bonus ? null : ownToday.find((e) => e.ai_score == null)
    if (waiting) {
      const review = await retryPendingReview({ ...waiting, language })
      if (review) {
        Object.assign(waiting, {
          ai_score: review.score,
          ai_feedback: review.feedback,
          ai_details: { improvements: review.improvements, alternatives: review.alternatives, fun_fact: review.fun_fact },
        })
      }
    }

    const todayEssays = ownToday.map((e) => {
      const details = (e.ai_details ?? {}) as { improvements?: unknown[]; alternatives?: unknown[]; fun_fact?: string }
      return {
        topic: e.topic,
        content: e.content,
        is_bonus: e.is_bonus,
        // Saved, but the AI has not reviewed it yet
        pending: e.ai_score == null,
        review: {
          score: e.ai_score ?? 0,
          feedback: e.ai_feedback ?? '',
          word_count: e.word_count ?? 0,
          improvements: details.improvements ?? [],
          alternatives: details.alternatives ?? [],
          fun_fact: details.fun_fact ?? '',
        },
      }
    })

    let topic = ''
    let words: Word[] = []

    const set = await getCurrentSet(supabase, user.id, language, uiLang)

    // The extra essay: its own assignment, written for this learner
    if (bonus && set && ownToday.length > 0) {
      const extra = await bonusAssignment(supabase, user.id, uiLang, set.id, set.level, language, ownToday)
      if (extra) {
        return NextResponse.json({
          topic: extra.topic,
          suggested_words: extra.words,
          essay_done_today: todayActivity?.essay_done ?? false,
          today_essays: todayEssays,
        })
      }
    }

    if (set?.essay_topic) {
      topic = set.essay_topic
      words = set.essay_words ?? []
    } else if (set) {
      // First essay of this set: build the assignment once and keep it on the set
      const sentences = await loadSetSentences(supabase, user.id, set.id)
      if (sentences.length > 0) {
        // A set written for a situation of the goal's plan gets a role-play of it
        const plan = await storedGoalPlan(supabase, user.id, language)
        const situation = stepByTitle(plan, sentences.find((s) => s.custom_topic)?.custom_topic) ?? undefined
        try {
          const result = await generateJson<{ topic: string; words: Word[] }>(
            AI_MODELS.essayTopic,
            essayTopicPrompt({
              language,
              interfaceLanguage: uiLang,
              level: set.level,
              sentences: sentences.map((s) => ({ text: s.sentence_text, translation: s.translation })),
              focus: await getFocusHints(supabase, user.id, language),
              ...(await profileForPrompt(supabase, user.id)),
              situation,
            }),
            ESSAY_TOPIC_SCHEMA
          )
          topic = result.topic.trim()
          words = (result.words ?? []).filter((w) => w.text && w.translation).slice(0, 8)
          if (topic) {
            await createAdminClient()
              .from('sentence_sets')
              .update({ essay_topic: topic, essay_words: words })
              .eq('id', set.id)
          }
        } catch (err) {
          console.error('[topic] AI error:', err)
        }
      }
    }

    if (!topic) {
      const options = getMessages(uiLang).server.fallbackTopics
      topic = options[new Date().getDay() % options.length]
    }

    return NextResponse.json({
      topic,
      suggested_words: words,
      essay_done_today: todayActivity?.essay_done ?? false,
      today_essays: todayEssays,
    })
  } catch (err) {
    console.error('Topic route error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}

type Bonus = { topic: string; words: Word[]; created_at: string }
type Written = { topic: string; content: string; ai_details: unknown; created_at: string }

/**
 * The extra essay's assignment, kept on the set. A new one is made only after
 * the previous one was written, so opening the page again costs no AI call.
 * Null (the caller falls back to the set's own words) until migration
 * 20261202150000_bonus_essay runs, or when the AI fails.
 */
async function bonusAssignment(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  uiLang: InterfaceLang,
  setId: string,
  level: Level,
  language: LearningLang,
  written: Written[]
): Promise<Bonus | null> {
  const { data, error } = await supabase.from('sentence_sets').select('bonus_essay').eq('id', setId).maybeSingle()
  if (error) return null
  const stored = data?.bonus_essay as Bonus | null
  const latest = written[0].created_at
  if (stored?.topic && stored.created_at > latest) return stored

  try {
    const result = await generateJson<{ topic: string; words: Word[] }>(
      AI_MODELS.essayTopic,
      bonusEssayTopicPrompt({
        language,
        interfaceLanguage: uiLang,
        level,
        profile: await getLearnerProfile(supabase, userId, language, level),
        todayEssays: written.slice(0, 3).map((e) => ({
          topic: sanitizePromptText(e.topic, 200),
          content: sanitizePromptText(e.content, 800),
          mistakes: ((e.ai_details as { improvements?: { original: string; better: string }[] } | null)?.improvements ?? [])
            .filter((i) => i.original && i.better)
            .map((i) => ({ wrong: sanitizePromptText(i.original, 80), right: sanitizePromptText(i.better, 80) })),
        })),
      }),
      ESSAY_TOPIC_SCHEMA
    )
    const topic = result.topic.trim()
    const words = (result.words ?? []).filter((w) => w.text && w.translation).slice(0, 8)
    if (!topic) return null
    const next: Bonus = { topic, words, created_at: new Date().toISOString() }
    await createAdminClient().from('sentence_sets').update({ bonus_essay: next }).eq('id', setId)
    return next
  } catch (err) {
    console.error('[topic] bonus AI error:', err)
    return null
  }
}

/** "About me" and "my goal" for the essay topic ('*': works before the goal column exists) */
async function profileForPrompt(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data } = await supabase.from('user_profiles').select('*').eq('id', userId).maybeSingle()
  return {
    aboutMe: sanitizePromptText((data?.about_me as string | null) ?? '', LIMITS.aboutMeMaxChars) || undefined,
    goal: sanitizePromptText((data?.learning_goal as string | null) ?? '', LIMITS.goalMaxChars) || undefined,
  }
}
