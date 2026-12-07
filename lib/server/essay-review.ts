import { createAdminClient } from '@/lib/supabase/admin'
import { AI_MODELS, generateJson } from '@/lib/server/ai'
import { ESSAY_SCHEMA, essayPrompt } from '@/lib/server/prompts'
import { sanitizePromptText } from '@/lib/server/access'
import type { Gender, InterfaceLang, LearningLang, Level } from '@/types/database'

// ============================================
// The AI review of an essay. The essay is saved first; when the AI is down
// the row waits with ai_score null and the review is done on a later visit
// (never a made-up score). What the retry needs is kept in ai_details.pending.
// ============================================

export type EssayReviewResult = {
  score: number
  feedback: string
  words_used: string[]
  improvements: { original: string; better: string; why: string }[]
  alternatives: { phrase: string; options: string[] }[]
  fun_fact: string
}

export type PendingReview = {
  level: Level
  interface_language: InterfaceLang
  /** The assignment's words (already sanitized) */
  assigned: string[]
  /** From settings, for the forms addressing the learner */
  gender?: Gender | null
}

export async function reviewEssay(input: {
  language: LearningLang
  topic: string
  content: string
} & PendingReview): Promise<EssayReviewResult> {
  const parsed = await generateJson<EssayReviewResult>(
    AI_MODELS.essay,
    essayPrompt({
      language: input.language,
      interfaceLanguage: input.interface_language,
      level: input.level,
      topic: sanitizePromptText(input.topic, 200),
      content: input.content,
      assignedWords: input.assigned,
      gender: input.gender,
    }),
    ESSAY_SCHEMA
  )
  const score = Math.round(Number(parsed.score))
  if (!Number.isFinite(score)) throw new Error('Essay review without a score')
  return {
    score: Math.min(10, Math.max(1, score)),
    feedback: String(parsed.feedback ?? ''),
    words_used: Array.isArray(parsed.words_used) ? parsed.words_used.map(String) : [],
    improvements: Array.isArray(parsed.improvements) ? parsed.improvements : [],
    alternatives: (Array.isArray(parsed.alternatives) ? parsed.alternatives : [])
      .filter((a) => !isAssignedPhrase(a.phrase, input.assigned)),
    fun_fact: String(parsed.fun_fact ?? ''),
  }
}

/** Writes a finished review onto the saved essay */
export async function saveReview(essayId: string, review: EssayReviewResult) {
  const { error } = await createAdminClient()
    .from('user_essays')
    .update({
      ai_score: review.score,
      ai_feedback: review.feedback,
      ai_details: { improvements: review.improvements, alternatives: review.alternatives, fun_fact: review.fun_fact },
      words_used: review.words_used,
    })
    .eq('id', essayId)
  if (error) console.error('[essay] save review error:', error.message)
  return !error
}

/** Tries again the review of a saved essay that is still waiting for it */
export async function retryPendingReview(essay: {
  id: string
  language: LearningLang
  topic: string
  content: string
  ai_details: unknown
}): Promise<EssayReviewResult | null> {
  const pending = (essay.ai_details as { pending?: PendingReview } | null)?.pending
  if (!pending) return null
  try {
    const review = await reviewEssay({ language: essay.language, topic: essay.topic, content: essay.content, ...pending })
    return (await saveReview(essay.id, review)) ? review : null
  } catch (err) {
    console.error('[essay] retry review error:', err)
    return null
  }
}

const norm = (s: string) => s.toLowerCase().replace(/[¿?¡!.,;:«»"']/g, '').replace(/\s+/g, ' ').trim()

/** An "alternative" that only swaps out an assigned word defeats the exercise */
export function isAssignedPhrase(phrase: unknown, assigned: string[]): boolean {
  const p = norm(String(phrase ?? ''))
  return !!p && assigned.some((w) => norm(w) === p)
}
