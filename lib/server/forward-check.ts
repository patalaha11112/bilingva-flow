import type { SupabaseClient } from '@supabase/supabase-js'
import { AI_MODELS, generateJson } from '@/lib/server/ai'
import { FORWARD_CHECK_SCHEMA, forwardCheckPrompt } from '@/lib/server/prompts'
import { sanitizePromptText } from '@/lib/server/access'
import { getGender } from '@/lib/server/persona'
import { matchWords, tokenize } from '@/lib/word-diff'
import type { InterfaceLang, LearningLang } from '@/types/database'
import type { ForwardIssue } from '@/types/back-translation'

// ============================================
// Step 1 of the bidirectional translation: before the learner's translation
// into their own language is saved, check that it kept the meaning. A wrong
// meaning here would make tomorrow's step 2 grade them against a text that
// never said it. Never blocks saving: when the AI is unavailable, it saves.
// ============================================

/** Nearly the same words as the reference translation: no need to ask the AI */
export function closeToReference(reference: string, attempt: string): boolean {
  const ref = tokenize(reference).filter((t) => t.norm)
  const mine = tokenize(attempt).filter((t) => t.norm)
  if (!ref.length || !mine.length) return false
  const match = matchWords(ref, mine)
  const covered = match.a.filter(Boolean).length / ref.length
  const extra = match.b.filter((m) => !m).length
  return covered >= 0.85 && extra <= Math.max(1, Math.round(ref.length * 0.15))
}

/** The place where the meaning drifted, or null when it is fine (or could not be checked) */
export async function checkForwardMeaning(
  supabase: SupabaseClient,
  opts: { userId: string; sentenceId: string; language: LearningLang; interfaceLanguage: InterfaceLang; text: string }
): Promise<ForwardIssue | null> {
  const { data: sentence } = await supabase
    .from('sentences')
    .select('sentence_text, translation')
    .eq('id', opts.sentenceId)
    .maybeSingle()
  if (!sentence?.translation || closeToReference(sentence.translation, opts.text)) return null

  try {
    const result = await generateJson<{ verdict: 'ok' | 'drift'; fragment: string; note: string }>(
      AI_MODELS.forwardCheck,
      forwardCheckPrompt({
        language: opts.language,
        interfaceLanguage: opts.interfaceLanguage,
        sentence: sentence.sentence_text,
        reference: sentence.translation,
        attempt: sanitizePromptText(opts.text, 1000),
        gender: await getGender(supabase, opts.userId),
      }),
      FORWARD_CHECK_SCHEMA
    )
    if (result.verdict !== 'drift' || !result.note?.trim()) return null
    return { fragment: result.fragment?.trim() ?? '', note: result.note.trim() }
  } catch (err) {
    console.error('[back-t] meaning check failed, saving without it:', err instanceof Error ? err.message : err)
    return null
  }
}
