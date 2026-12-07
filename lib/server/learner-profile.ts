import type { SupabaseClient } from '@supabase/supabase-js'
import { getFocusHints } from '@/lib/server/reports'
import { sanitizePromptText } from '@/lib/server/access'
import { personaOf } from '@/lib/server/persona'
import type { Gender, LearningLang, Level } from '@/types/database'

// ============================================
// What the sentence prompt knows about one learner, so a new set is written
// for them: who they are ("about me"), the exact sublevel, this week's focus,
// words they already understand or stumble on, and last week's mistakes.
// Everything is read with the user's own client (RLS: own rows only).
// ============================================

export type LearnerProfile = {
  /** Test sublevel when it matches the chosen level: "A2+" */
  sublevel: string | null
  aboutMe: string | null
  /** "My goal": what they are preparing for now (their own words) */
  goal: string | null
  focus: string[]
  /** Parts the learner marked as understood lately */
  known: string[]
  /** Parts of opened sentences the learner did not mark */
  struggles: string[]
  /** From round trips and essays of the last days */
  mistakes: { wrong: string; right: string }[]
  /** Story topics of the learner's latest personal sentences, newest first */
  recentTopics: string[]
  /** From settings; null when not said */
  gender: Gender | null
  age: number | null
}


const MISTAKE_DAYS = 7
const KNOWN_MAX = 20
const STRUGGLES_MAX = 10
const MISTAKES_MAX = 8
const ABOUT_MAX = 600
const GOAL_MAX = 400

const clean = (s: string, max = 80) => sanitizePromptText(s, max)
const unique = (items: string[]) => [...new Map(items.filter(Boolean).map((s) => [s.toLowerCase(), s])).values()]

export async function getLearnerProfile(
  supabase: SupabaseClient,
  userId: string,
  language: LearningLang,
  level: Level
): Promise<LearnerProfile> {
  const since = new Date(Date.now() - MISTAKE_DAYS * 86_400_000).toISOString()

  const [profile, placement, focus, seen, backT, essays, own] = await Promise.all([
    // '*': still works before the learning_goal column exists
    supabase.from('user_profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('placement_results').select('result').eq('user_id', userId).eq('language', language)
      .order('created_at', { ascending: false }).limit(1).maybeSingle(),
    getFocusHints(supabase, userId, language).catch(() => [] as string[]),
    supabase.from('user_sentences').select('understood_parts, sentences(sentence_parts(id, text))')
      .eq('user_id', userId).eq('language', language).not('last_shown_at', 'is', null)
      .order('last_shown_at', { ascending: false }).limit(40),
    supabase.from('back_translations').select('ai_feedback').eq('user_id', userId).eq('language', language)
      .gte('back_at', since).order('back_at', { ascending: false }).limit(10),
    supabase.from('user_essays').select('ai_details').eq('user_id', userId).eq('language', language)
      .gte('created_at', since).order('created_at', { ascending: false }).limit(5),
    supabase.from('sentences').select('custom_topic').eq('owner_id', userId).eq('language', language)
      .not('custom_topic', 'is', null).order('created_at', { ascending: false }).limit(40),
  ])

  const sub = (placement.data?.result as { sublevel?: string } | null)?.sublevel ?? null

  const known: string[] = []
  const struggles: string[] = []
  for (const row of (seen.data ?? []) as unknown as { understood_parts: string[] | null; sentences: { sentence_parts: { id: string; text: string }[] } | null }[]) {
    const understood = new Set(row.understood_parts ?? [])
    for (const p of row.sentences?.sentence_parts ?? []) {
      ;(understood.has(p.id) ? known : struggles).push(clean(p.text, 40))
    }
  }

  const mistakes: { wrong: string; right: string }[] = []
  for (const r of backT.data ?? []) {
    for (const c of ((r.ai_feedback as { corrections?: { yours: string; better: string }[] } | null)?.corrections ?? [])) {
      if (c.yours && c.better) mistakes.push({ wrong: clean(c.yours), right: clean(c.better) })
    }
  }
  for (const e of essays.data ?? []) {
    for (const i of ((e.ai_details as { improvements?: { original: string; better: string }[] } | null)?.improvements ?? [])) {
      if (i.original && i.better) mistakes.push({ wrong: clean(i.original), right: clean(i.better) })
    }
  }

  const aboutMe = profile.data?.about_me ? clean(profile.data.about_me, ABOUT_MAX) : null
  const goal = profile.data?.learning_goal ? clean(profile.data.learning_goal, GOAL_MAX) : null

  return {
    sublevel: sub && sub.replace(/[+-]$/, '') === level ? sub : null,
    aboutMe: aboutMe || null,
    goal: goal || null,
    focus,
    known: unique(known).slice(0, KNOWN_MAX),
    struggles: unique(struggles).filter((s) => !known.includes(s)).slice(0, STRUGGLES_MAX),
    mistakes: [...new Map(mistakes.map((m) => [m.right.toLowerCase(), m])).values()].slice(0, MISTAKES_MAX),
    recentTopics: unique((own.data ?? []).map((r) => r.custom_topic as string)).slice(0, 6),
    ...personaOf(profile.data),
  }
}
