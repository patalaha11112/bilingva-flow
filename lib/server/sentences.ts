import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { localized } from '@/lib/languages'
import { AI_MODELS, generateJson } from '@/lib/server/ai'
import { PERSONAL_SENTENCES_SCHEMA, SENTENCES_SCHEMA, sentencesPrompt, type PersonalStory } from '@/lib/server/prompts'
import { getLearnerProfile, type LearnerProfile } from '@/lib/server/learner-profile'
import { sanitizePromptText } from '@/lib/server/access'
import { localDate } from '@/lib/server/activity'
import { getFocusHints } from '@/lib/server/reports'
import type { GeneratedSentence, InterfaceLang, LearningLang, Level, SentenceWithParts } from '@/types/database'
import { SET_SIZE } from '@/lib/daily-goals'
import { advancePlan, getGoalPlan, stepByTitle, stepOf } from '@/lib/server/goal-plan'

// ============================================
// Sentence sets: the sentences the user works through on the daily path.
// The current set is the user's latest set for a learning + interface
// language. Sets are written with the service role (users can only read them).
// ============================================

export const SENTENCE_FIELDS =
  'id, sentence_text, translation, topic_id, custom_topic, language, interface_language, sentence_parts(*)'

export interface SentenceSet {
  id: string
  level: Level
  created_on: string
  completed_on: string | null
  essay_topic: string | null
  essay_words: { text: string; translation: string }[] | null
}

const SET_FIELDS = 'id, level, created_on, completed_on, essay_topic, essay_words'

export async function getCurrentSet(
  supabase: SupabaseClient,
  userId: string,
  language: LearningLang,
  interfaceLanguage: InterfaceLang
): Promise<SentenceSet | null> {
  const { data, error } = await supabase
    .from('sentence_sets')
    .select(SET_FIELDS)
    .eq('user_id', userId)
    .eq('language', language)
    .eq('interface_language', interfaceLanguage)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) console.error('[sets] current error:', error.message)
  return (data as SentenceSet | null) ?? null
}

/** Starts a new set: the previous set's sentences stop being active */
export async function createSet(
  supabase: SupabaseClient,
  opts: { userId: string; language: LearningLang; interfaceLanguage: InterfaceLang; level: Level; tz: string; previousSetId?: string }
): Promise<SentenceSet | null> {
  const admin = createAdminClient()
  if (opts.previousSetId) {
    await supabase.from('user_sentences').update({ is_active: false }).eq('user_id', opts.userId).eq('set_id', opts.previousSetId)
  }
  const { data, error } = await admin
    .from('sentence_sets')
    .insert({
      user_id: opts.userId,
      language: opts.language,
      interface_language: opts.interfaceLanguage,
      level: opts.level,
      created_on: localDate(opts.tz),
    })
    .select(SET_FIELDS)
    .single()
  if (error) {
    console.error('[sets] create error:', error.message)
    return null
  }
  return data as SentenceSet
}

/** Sentences of a set, with parts, in the order they were added */
export async function loadSetSentences(supabase: SupabaseClient, userId: string, setId: string) {
  const { data: rows } = await supabase
    .from('user_sentences')
    .select('sentence_id')
    .eq('user_id', userId)
    .eq('set_id', setId)
    .order('first_seen_at', { ascending: true })
  const ids = (rows ?? []).map((r) => r.sentence_id as string)
  if (ids.length === 0) return []
  const { data } = await supabase.from('sentences').select(SENTENCE_FIELDS).in('id', ids)
  const byId = new Map(((data ?? []) as SentenceWithParts[]).map((s) => [s.id, s]))
  return ids.map((id) => byId.get(id)).filter((s): s is SentenceWithParts => !!s)
}

/** Adds sentences to the user's set */
export async function linkSentences(
  supabase: SupabaseClient,
  userId: string,
  language: LearningLang,
  setId: string,
  sentenceIds: string[]
) {
  if (sentenceIds.length === 0) return
  const { error } = await supabase.from('user_sentences').insert(
    sentenceIds.map((sentence_id) => ({
      user_id: userId,
      sentence_id,
      language,
      set_id: setId,
      understood_parts: [],
      is_active: true,
    }))
  )
  if (error) console.error('[sentences] link error:', error.message)
}

export async function fetchUserProgress(supabase: SupabaseClient, userId: string, sentenceIds: string[]) {
  if (sentenceIds.length === 0) return {}
  const { data, error } = await supabase
    .from('user_sentences')
    .select('sentence_id, understood_parts, all_understood, fully_mastered')
    .eq('user_id', userId)
    .in('sentence_id', sentenceIds)
  if (error) console.error('[sentences] progress error:', error.message)
  return Object.fromEntries((data ?? []).map((row) => [row.sentence_id, row]))
}

/** New sentences the user hasn't seen in the last 24 hours (AI cost guard) */
export async function sentencesLinkedLastDay(supabase: SupabaseClient, userId: string, language: LearningLang) {
  const { count } = await supabase
    .from('user_sentences')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('language', language)
    .gte('first_seen_at', new Date(Date.now() - 86_400_000).toISOString())
  return count ?? 0
}

/**
 * Marks the set completed when every sentence in it is fully understood (and
 * un-marks it if the user un-ticks a part on the same day).
 */
export async function updateSetCompletion(supabase: SupabaseClient, userId: string, setId: string, tz: string) {
  const { data: rows } = await supabase
    .from('user_sentences')
    .select('all_understood')
    .eq('user_id', userId)
    .eq('set_id', setId)
  const { data: set } = await supabase.from('sentence_sets').select('completed_on').eq('id', setId).maybeSingle()
  if (!rows || rows.length === 0 || !set) return

  const complete = rows.every((r) => r.all_understood)
  const today = localDate(tz)
  // A set completed on an earlier day stays completed (the next set may already be open)
  if (set.completed_on && set.completed_on < today) return
  const completed_on = complete ? set.completed_on ?? today : null
  if (completed_on !== set.completed_on) {
    await createAdminClient().from('sentence_sets').update({ completed_on }).eq('id', setId)
  }
}

/** A story already in the set, for new sentences to continue */
export type ContinueStory = { topic: string; sentences: { text: string; translation: string }[] }

/** The latest story among these sentences (its topic and its sentences, in order); none when no sentence has a topic */
export function storyToContinue(sentences: Pick<SentenceWithParts, 'sentence_text' | 'translation' | 'custom_topic'>[]): ContinueStory | undefined {
  const last = [...sentences].reverse().find((s) => s.custom_topic)
  if (!last?.custom_topic) return undefined
  return {
    topic: last.custom_topic,
    sentences: sentences
      .filter((s) => s.custom_topic === last.custom_topic)
      .slice(-8)
      .map((s) => ({ text: sanitizePromptText(s.sentence_text, 300), translation: sanitizePromptText(s.translation, 300) })),
  }
}

/**
 * Shared-pool sentences for one set: from one topic, in the order they were
 * written (a generated story's sentences are saved one after another), so a
 * fallback set is not five unrelated scenes.
 */
export function pickOneTopic<T extends { id: string; topic_id: string | null; custom_topic: string | null }>(pool: T[], count: number): T[] {
  const groups = new Map<string, T[]>()
  for (const s of pool) {
    const key = s.topic_id ?? s.custom_topic ?? ''
    groups.set(key, [...(groups.get(key) ?? []), s])
  }
  const ordered = [...groups.values()].sort((a, b) => b.length - a.length)
  const result = ordered.find((g) => g.length >= count)?.slice(0, count) ?? []
  if (result.length) return result
  // No topic has enough: the biggest topics, one after another
  return ordered.flat().slice(0, count)
}

/** New sentences for a set: written for this learner, else unseen ones from the shared pool, topped up with freshly generated shared ones */
export async function getNewSentences(
  supabase: SupabaseClient,
  opts: {
    userId: string
    language: LearningLang
    level: Level
    interfaceLanguage: InterfaceLang
    count: number
    topicId?: string
    customTopic?: string
    /** Top-up of a set that already holds a story: the new sentences continue it */
    continueStory?: ContinueStory
  }
) {
  const { userId, language, level, interfaceLanguage, topicId, customTopic } = opts
  if (opts.count <= 0) return []

  // Written for this learner first; the shared pool only fills what is missing
  const personal = !topicId && !customTopic && (await hasOwnerColumn())
    ? await getPersonalSentences(supabase, opts)
    : []
  if (personal.length >= opts.count) return personal
  const count = opts.count - personal.length

  const { data: seenData } = await supabase
    .from('user_sentences')
    .select('sentence_id')
    .eq('user_id', userId)
    .eq('language', language)
  const seen = new Set((seenData ?? []).map((r) => r.sentence_id))

  let query = supabase
    .from('sentences')
    .select(SENTENCE_FIELDS)
    .eq('language', language)
    .eq('interface_language', interfaceLanguage)
    .eq('level', level)
  if (topicId) query = query.eq('topic_id', topicId)
  if (customTopic) query = query.eq('custom_topic', customTopic)
  // Other learners' personal sentences are not part of the pool
  if (await hasOwnerColumn()) query = query.is('owner_id', null)
  const { data: pool } = await query.order('created_at', { ascending: true })

  const unseen = ((pool ?? []) as SentenceWithParts[]).filter((s) => !seen.has(s.id))
  // A chosen topic is one topic already; otherwise keep the fallback to one topic
  const fromPool = topicId || customTopic ? unseen.slice(0, count) : pickOneTopic(unseen, count)
  const result = [...personal, ...fromPool]
  const toGenerate = opts.count - result.length
  if (toGenerate <= 0) return result

  let topicName = customTopic ?? ''
  if (!topicName && topicId) {
    const { data: topic } = await supabase.from('topics').select('name').eq('id', topicId).single()
    if (topic) topicName = localized(topic.name, interfaceLanguage)
  }

  const focus = await getFocusHints(supabase, userId, language)
  const generated = await generateSentences({ language, level, topicName, interfaceLanguage, count: toGenerate, focus })

  result.push(...(await saveSentences(generated, {
    language, level, interfaceLanguage,
    topic_id: topicId ?? null,
    custom_topic: customTopic ?? null,
  })))
  return result
}

async function generateSentences(params: {
  language: LearningLang
  level: Level
  topicName: string
  interfaceLanguage: InterfaceLang
  count: number
  focus: string[]
}): Promise<GeneratedSentence[]> {
  try {
    const parsed = await generateJson<GeneratedSentence[]>(AI_MODELS.sentences, sentencesPrompt(params), SENTENCES_SCHEMA)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((s) => s.sentence_text && s.translation && Array.isArray(s.parts) && s.parts.length > 0)
      .slice(0, params.count)
  } catch (err) {
    console.error('[sentences] AI error:', err)
    return []
  }
}

// ─────────────────────────────────────────────
// Personal sentences
// ─────────────────────────────────────────────

/** Sentences rows with their parts, written with the service role */
async function saveSentences(
  generated: GeneratedSentence[],
  fields: { language: LearningLang; level: Level; interfaceLanguage: InterfaceLang; topic_id: string | null; custom_topic: string | null; owner_id?: string }
) {
  const admin = createAdminClient()
  const saved = []
  for (const s of generated) {
    const { data: row } = await admin
      .from('sentences')
      .insert({
        language: fields.language,
        level: fields.level,
        topic_id: fields.topic_id,
        custom_topic: fields.custom_topic,
        ...(fields.owner_id ? { owner_id: fields.owner_id } : {}),
        sentence_text: s.sentence_text,
        interface_language: fields.interfaceLanguage,
        translation: s.translation,
        ai_model: 'gemini',
        times_shown: 0,
      })
      .select('id')
      .single()
    if (!row) continue

    await admin.from('sentence_parts').insert(
      s.parts.map((part, index) => ({
        sentence_id: row.id,
        order_index: index,
        text: part.text,
        translation: part.translation,
        pronunciation: part.pronunciation,
        explanation: part.explanation ?? null,
        tip: part.tip ?? null,
      }))
    )
    const { data: full } = await admin.from('sentences').select(SENTENCE_FIELDS).eq('id', row.id).single()
    if (full) saved.push(full)
  }
  return saved
}

/**
 * Personal sentences need sentences.owner_id (migration 20261202120000):
 * without it they would land in the shared pool. Checked until it is there.
 */
let ownerColumnReady = false
async function hasOwnerColumn() {
  if (ownerColumnReady) return true
  const { error } = await createAdminClient().from('sentences').select('owner_id').limit(1)
  ownerColumnReady = !error
  return ownerColumnReady
}

/**
 * Which story today: with a goal, two days in three prepare for it and the
 * third is about their life (or any scene); without one, as before.
 */
function storyMode(profile: LearnerProfile, dayNumber: number): PersonalStory['mode'] {
  const third = dayNumber % 3 === 2
  if (profile.goal) return third ? (profile.aboutMe ? 'personal' : 'general') : 'goal'
  return profile.aboutMe && !third ? 'personal' : 'general'
}

/**
 * A set written for this learner: their life (two stories of three) or an
 * everyday scene, at their sublevel, with their focus, the words they stumble
 * on and last week's mistakes. "+ one more" continues the current story.
 * Empty when the AI fails; the caller falls back to the shared pool.
 */
async function getPersonalSentences(
  supabase: SupabaseClient,
  opts: { userId: string; language: LearningLang; level: Level; interfaceLanguage: InterfaceLang; count: number; continueStory?: ContinueStory }
) {
  const { userId, language, level, interfaceLanguage, count, continueStory } = opts
  const profile = await getLearnerProfile(supabase, userId, language, level)

  const dayNumber = Math.floor(Date.now() / 86_400_000)
  const continuing = count < SET_SIZE && !!continueStory?.sentences.length
  const mode = continuing ? 'continue' : storyMode(profile, dayNumber)
  // Goal days go through the goal's plan, one real situation a day
  const plan = profile.goal && (mode === 'goal' || continuing) ? await getGoalPlan(supabase, userId, language) : null
  const today = mode === 'goal' && plan ? stepOf(plan) : null
  // A top-up continues the story already in the set (with its sentences, not just its name);
  // with no story there, the new sentences make a short story of their own
  const story: PersonalStory = continuing
    ? { profile, mode: 'continue', topic: continueStory!.topic, previous: continueStory!.sentences, step: stepByTitle(plan, continueStory!.topic) ?? undefined }
    : { profile, mode, step: today?.step }

  try {
    const parsed = await generateJson<{ topic: string; sentences: GeneratedSentence[] }>(
      AI_MODELS.sentences,
      sentencesPrompt({ language, level, topicName: '', interfaceLanguage, count, focus: profile.focus, learner: story }),
      PERSONAL_SENTENCES_SCHEMA
    )
    const sentences = (Array.isArray(parsed?.sentences) ? parsed.sentences : [])
      .filter((s) => s.sentence_text && s.translation && Array.isArray(s.parts) && s.parts.length > 0)
      .slice(0, count)
    if (!sentences.length) return []
    // A plan step keeps its own title as the topic: later top-ups and the essay find the situation by it
    const topic = story.mode === 'continue' ? story.topic! : today ? today.step.title : sanitizePromptText(parsed.topic || 'everyday life', 80)
    const saved = await saveSentences(sentences, {
      language, level, interfaceLanguage, topic_id: null, custom_topic: topic, owner_id: userId,
    })
    if (saved.length && plan && today) await advancePlan(userId, plan, today.index)
    return saved
  } catch (err) {
    console.error('[sentences] personal set failed, using the shared pool:', err instanceof Error ? err.message : err)
    return []
  }
}
