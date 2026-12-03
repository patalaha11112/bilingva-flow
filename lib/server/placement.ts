import { after } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { AI_MODELS, generateJson } from '@/lib/server/ai'
import { PLACEMENT_CHECK_SCHEMA, PLACEMENT_SCHEMA, placementCheckPrompt, placementItemsPrompt, placementItemsSchema, placementPrompt } from '@/lib/server/prompts'
import { sanitizePromptText } from '@/lib/server/access'
import { LEVELS } from '@/core/constants'
import type { InterfaceLang, LearningLang, Level } from '@/types/database'
import type { PlacementResult, PlacementTest } from '@/types/placement'
import { POINTS, SUBLEVEL_COPIES, VERDICT_SHARE, estimate, partsShare, pointToLevel, withWriting, type Evidence, type Sublevel, type TranslationVerdict } from '@/core/placement-ladder'

// ============================================
// Level test. The sentence bank (placement_items) is shared content, built by
// the AI once per language pair and kept. Steps 1 (mark the parts you understand) and 2
// (translate) form one adaptive test over 17 points A1−…C2 (core/placement-ladder.ts);
// the essay moves the level by one point at most. Results are written with the service role.
// ============================================

/**
 * Sentences are kept with variant = BANK + copy * 3 + sign (0 = minus, 1 = plain,
 * 2 = plus), so a point fits the table (level A2 + sign 2 = A2+). kind 'understand' (step 1): parts = the
 * chunks to tap, [{text, translation}], only the text is sent. kind 'translate' (step 2):
 * translation = the reference, never sent to the page. Rows of older banks
 * (variants below BANK) are ignored; the new bank is built on the next test.
 */
const BANK = 40

type Kind = 'understand' | 'translate'

type ItemRow = {
  id: string
  kind: Kind
  level: Level
  variant: number
  sentence_text: string
  translation: string
  parts: unknown
}

const ITEM_FIELDS = 'id, kind, level, variant, sentence_text, translation, parts'

const subOf = (row: ItemRow) => LEVELS.indexOf(row.level) * 3 + ((row.variant - BANK) % 3)
const copyOf = (row: ItemRow) => Math.floor((row.variant - BANK) / 3)
const chunksOf = (row: ItemRow) =>
  (Array.isArray(row.parts) ? row.parts : []).filter((p): p is { text: string; translation: string } => typeof p?.text === 'string' && !!p.text.trim())

async function loadItems(language: LearningLang, interfaceLanguage: InterfaceLang): Promise<ItemRow[]> {
  const { data } = await createAdminClient()
    .from('placement_items')
    .select(ITEM_FIELDS)
    .eq('language', language)
    .eq('interface_language', interfaceLanguage)
    .gte('variant', BANK)
  return ((data ?? []) as ItemRow[])
    .filter((r) => POINTS[subOf(r)] && copyOf(r) < SUBLEVEL_COPIES)
    .filter((r) => r.kind === 'translate' || chunksOf(r).length >= 2)
}

/**
 * The bank is built by level (A: A1−, A1, A1+ …) and kind, in small AI calls:
 * first FIRST_COPIES sentences per point so the first test starts quickly,
 * the rest after the response (the test is usable with one per point).
 */
const PARTS: { kind: Kind; subs: number[] }[] = (['understand', 'translate'] as const).flatMap((kind) =>
  LEVELS.map((_, level) => ({ kind, subs: [0, 1, 2].map((sign) => level * 3 + sign).filter((p) => p < POINTS.length) })))
const FIRST_COPIES = 2
/** AI calls at once (the free tier limits requests per minute) */
const CONCURRENCY = 4
/** In the background fewer, to leave room for the checks of the running test */
const BACKGROUND_CONCURRENCY = 1

type Part = (typeof PARTS)[number]

const has = (items: ItemRow[], part: Part, copies: number[]) =>
  part.subs.every((sub) => copies.every((copy) => items.some((i) => i.kind === part.kind && subOf(i) === sub && copyOf(i) === copy)))

const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i)

type GeneratedItem = { sublevel: string; copy: number; sentence_text: string; meaning: string; parts?: { text: string; translation: string }[] }

/** Generates copies [from, to) of one part and saves them */
async function buildPart(language: LearningLang, interfaceLanguage: InterfaceLang, part: Part, from: number, to: number) {
  const count = to - from
  const generated = await generateJson<GeneratedItem[]>(
    AI_MODELS.placementItems,
    placementItemsPrompt({ language, interfaceLanguage, kind: part.kind, sublevels: part.subs.map((s) => POINTS[s]), copies: count }),
    placementItemsSchema(part.kind, part.subs.map((s) => POINTS[s]), count)
  )
  const rows = generated
    .filter((g) => g.sentence_text?.trim() && g.meaning?.trim() && g.copy >= 0 && g.copy < count)
    .map((g) => ({ ...g, sub: POINTS.indexOf(g.sublevel as Sublevel), chunks: (g.parts ?? []).filter((p) => p?.text?.trim()).map((p) => ({ text: p.text.trim(), translation: p.translation?.trim() ?? '' })) }))
    .filter((g) => part.subs.includes(g.sub) && (part.kind === 'translate' || g.chunks.length >= 2))
    .map((g) => ({
      language,
      interface_language: interfaceLanguage,
      kind: part.kind,
      level: pointToLevel(g.sub),
      variant: BANK + (from + g.copy) * 3 + (g.sub % 3),
      sentence_text: g.sentence_text.trim(),
      translation: g.meaning.trim(),
      parts: part.kind === 'understand' ? g.chunks : [],
    }))
  // Keep what is already there (another request may have built it in parallel)
  const { error } = await createAdminClient()
    .from('placement_items')
    .upsert(rows, { onConflict: 'language,interface_language,kind,level,variant', ignoreDuplicates: true })
  if (error) throw new Error(`bank insert failed: ${error.message}`)
}

/** Runs tasks with at most `limit` at once; failures are logged, not thrown */
async function runLimited(tasks: (() => Promise<void>)[], limit: number) {
  const queue = [...tasks]
  await Promise.all(Array.from({ length: Math.min(limit, queue.length) }, async () => {
    for (let task = queue.shift(); task; task = queue.shift()) {
      await task().catch((err) => console.error('[placement] bank part failed:', err instanceof Error ? err.message : err))
    }
  }))
}

/** One sentence per point of both kinds is enough to run a test */
const usable = (items: ItemRow[]) => PARTS.every((part) => part.subs.every((sub) => items.some((i) => i.kind === part.kind && subOf(i) === sub)))

/** The bank for a language pair; missing parts are built by the AI */
async function ensureItems(language: LearningLang, interfaceLanguage: InterfaceLang): Promise<ItemRow[]> {
  let items = await loadItems(language, interfaceLanguage)
  const first = range(0, FIRST_COPIES)
  if (!usable(items)) {
    await runLimited(
      PARTS.filter((part) => !has(items, part, first)).map((part) => () => buildPart(language, interfaceLanguage, part, 0, FIRST_COPIES)),
      CONCURRENCY
    )
    items = await loadItems(language, interfaceLanguage)
  }
  // The rest of the bank after the response
  const rest = range(FIRST_COPIES, SUBLEVEL_COPIES)
  const missing = PARTS.filter((part) => !has(items, part, rest))
  if (missing.length) {
    after(() => runLimited(
      missing.map((part) => () => buildPart(language, interfaceLanguage, part, FIRST_COPIES, SUBLEVEL_COPIES)),
      BACKGROUND_CONCURRENCY
    ))
  }
  return items
}

function shuffle<T>(list: T[]): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Test for the user: every sublevel's sentences in a random order, so retakes differ */
export async function getPlacementTest(opts: { language: LearningLang; interfaceLanguage: InterfaceLang }): Promise<PlacementTest> {
  const rows = await ensureItems(opts.language, opts.interfaceLanguage)
  const of = (kind: Kind, sub: number) => shuffle(rows.filter((r) => r.kind === kind && subOf(r) === sub))

  return {
    understand: POINTS.map((_, sub) => of('understand', sub)
      .map((r) => ({ id: r.id, sub, sentence_text: r.sentence_text, parts: chunksOf(r).map((p) => p.text) }))),
    translate: POINTS.map((_, sub) => of('translate', sub).map((r) => ({ id: r.id, sub, sentence_text: r.sentence_text }))),
  }
}

/** Step 2: how much of the meaning did a translation get? */
export async function checkPlacementTranslation(opts: {
  language: LearningLang
  interfaceLanguage: InterfaceLang
  id: string
  text: string
}): Promise<TranslationVerdict | null> {
  const { data } = await createAdminClient()
    .from('placement_items')
    .select(ITEM_FIELDS)
    .eq('id', opts.id)
    .eq('kind', 'translate')
    .maybeSingle()
  const item = data as ItemRow | null
  if (!item) return null
  const prompt = placementCheckPrompt({
    language: opts.language,
    interfaceLanguage: opts.interfaceLanguage,
    sentence: item.sentence_text,
    reference: item.translation,
    attempt: sanitizePromptText(opts.text, 1000),
  })
  // The student is waiting mid-test: one more try after a pause before giving up
  const check = () => generateJson<{ verdict: TranslationVerdict }>(AI_MODELS.placement, prompt, PLACEMENT_CHECK_SCHEMA)
  const verdict = await check().catch(async (err) => {
    console.error('[placement] check failed, retrying:', err instanceof Error ? err.message : err)
    await new Promise((r) => setTimeout(r, 4_000))
    return check()
  })
  return verdict.verdict in VERDICT_SHARE ? verdict.verdict : 'none'
}

export type PlacementAnswers = {
  language: LearningLang
  interfaceLanguage: InterfaceLang
  /** Step 1 in the order asked: how many parts the student marked as understood */
  answers: { id: string; understood: number; total: number }[]
  /** Step 2 in the order asked; text null = "I don't know"; verdict = the check's */
  translations: { id: string; text: string | null; verdict: TranslationVerdict }[]
  essay: string | null
}

/**
 * Scores a finished test (one AI call for the comment, strengths, focus areas
 * and writing level). Saves nothing: returns the result and the record of the
 * answers to keep with it.
 */
export async function scorePlacement(opts: PlacementAnswers & { aboutMe: string | null }): Promise<{ result: PlacementResult; record: Record<string, unknown> }> {
  const { language, interfaceLanguage, aboutMe } = opts
  const ids = [...opts.answers.map((a) => a.id), ...opts.translations.map((t) => t.id)]
  const { data: itemRows } = await createAdminClient()
    .from('placement_items')
    .select(ITEM_FIELDS)
    .in('id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000'])
  const items = new Map(((itemRows ?? []) as ItemRow[]).map((i) => [i.id, i]))

  const asked = opts.answers.flatMap((a) => {
    const item = items.get(a.id)
    return item?.kind === 'understand' ? [{ item, understood: a.understood, total: a.total, share: partsShare(a.understood, a.total) }] : []
  })
  const translated = opts.translations.flatMap((t) => {
    const item = items.get(t.id)
    return item?.kind === 'translate' ? [{ item, text: t.text, verdict: t.text ? t.verdict : 'none' as TranslationVerdict }] : []
  })

  // Both steps feed one estimate; each sentence counts the same
  const understandEvidence: Evidence[] = asked.map((a) => ({ point: subOf(a.item), share: a.share }))
  const translateEvidence: Evidence[] = translated.map((t) => ({ point: subOf(t.item), share: VERDICT_SHARE[t.verdict] }))
  const both = estimate([...understandEvidence, ...translateEvidence])
  const byStep = {
    understand: estimate(understandEvidence).sublevel,
    translate: translateEvidence.length ? estimate(translateEvidence).sublevel : null,
  }

  const graded = await generateJson<Omit<PlacementResult, 'level' | 'sublevel' | 'understanding_level' | 'understanding_sublevel' | 'steps' | 'confidence'>>(
    AI_MODELS.placement,
    placementPrompt({
      language,
      interfaceLanguage,
      understanding: asked.map((a) => ({
        sublevel: POINTS[subOf(a.item)],
        sentence: a.item.sentence_text,
        meaning: a.item.translation,
        share: a.total ? a.understood / a.total : 0,
      })),
      translations: translated.map((t) => ({
        sublevel: POINTS[subOf(t.item)],
        sentence: t.item.sentence_text,
        reference: t.item.translation,
        attempt: t.text,
        verdict: t.verdict,
      })),
      understandingSublevel: both.sublevel,
      essay: opts.essay,
      aboutMe,
    }),
    PLACEMENT_SCHEMA
  )

  const about = graded.about_me?.trim().slice(0, 2000) || aboutMe || ''
  const writing: Level | null = opts.essay ? graded.writing_level : null
  const finalPoint = withWriting(both.point, writing)
  const result: PlacementResult = {
    ...graded,
    writing_level: writing,
    confidence: both.confidence,
    understanding_level: both.level,
    understanding_sublevel: both.sublevel,
    steps: byStep,
    level: pointToLevel(finalPoint),
    sublevel: POINTS[finalPoint],
    about_me: about,
  }
  // The answers are kept with the result, to review how a level was reached
  const record = {
    ...result,
    answers: {
      understand: asked.map((a) => ({ id: a.item.id, sublevel: POINTS[subOf(a.item)], understood: a.understood, total: a.total })),
      translate: translated.map((t) => ({ id: t.item.id, sublevel: POINTS[subOf(t.item)], text: t.text, verdict: t.verdict })),
      essay: opts.essay,
    },
  }
  return { result, record }
}

/** Grades a learner's finished test, keeps the result and the revised "about me" */
export async function gradePlacement(supabase: SupabaseClient, opts: PlacementAnswers & { userId: string }): Promise<PlacementResult> {
  const { userId, language, interfaceLanguage } = opts
  const { data: profile } = await supabase.from('user_profiles').select('about_me').eq('id', userId).maybeSingle()
  const aboutMe = (profile?.about_me as string | null)?.trim() || null

  const { result, record } = await scorePlacement({ ...opts, aboutMe })

  const admin = createAdminClient()
  await admin.from('placement_results').insert({
    user_id: userId,
    language,
    interface_language: interfaceLanguage,
    level_estimate: result.level,
    result: record,
  })
  if (result.about_me && result.about_me !== aboutMe) {
    await admin.from('user_profiles').update({ about_me: result.about_me }).eq('id', userId)
  }
  return result
}

/** Tests taken in the last 24 hours (AI limit) */
export async function placementsLastDay(supabase: SupabaseClient, userId: string) {
  const { count } = await supabase
    .from('placement_results')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', new Date(Date.now() - 86_400_000).toISOString())
  return count ?? 0
}
