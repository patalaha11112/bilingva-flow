import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { AI_MODELS, generateJson } from '@/lib/server/ai'
import { PLACEMENT_CHECK_SCHEMA, PLACEMENT_SCHEMA, placementCheckPrompt, placementItemsPrompt, placementItemsSchema, placementPrompt } from '@/lib/server/prompts'
import { sanitizePromptText } from '@/lib/server/access'
import { LEVELS } from '@/core/constants'
import type { InterfaceLang, LearningLang, Level } from '@/types/database'
import type { PlacementResult, PlacementTest } from '@/types/placement'
import { SUBLEVELS, SUBLEVEL_COPIES, combineSteps, combineSublevels, isUnderstood, ladderStep, sublevelToLevel, type Sublevel } from '@/core/placement-ladder'

// ============================================
// Level test. The sentence bank (placement_items) is shared content, built by
// the AI once per language pair and kept. Steps 1 (mark the parts you understand) and 2
// (translate) are adaptive ladders over sublevels (core/placement-ladder.ts)
// and count the same; the essay moves the level by one sublevel at most. Results are written with the service role.
// ============================================

/**
 * Sentences are kept with variant = BANK + copy * 2 + plus, so a sublevel fits
 * the table (level A2 + plus = A2+). kind 'understand' (step 1): parts = the
 * chunks to tap, [{text, translation}], only the text is sent. kind 'translate' (step 2):
 * translation = the reference, never sent to the page. Rows of older banks
 * (variants below BANK) are ignored; the new bank is built on the next test.
 */
const BANK = 30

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

const subOf = (row: ItemRow) => LEVELS.indexOf(row.level) * 2 + ((row.variant - BANK) % 2)
const copyOf = (row: ItemRow) => Math.floor((row.variant - BANK) / 2)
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
    .filter((r) => SUBLEVELS[subOf(r)] && copyOf(r) < SUBLEVEL_COPIES)
    .filter((r) => r.kind === 'translate' || chunksOf(r).length >= 2)
}

/** The bank is built in four parts (kind × easy/hard half) so each AI answer stays small */
const PARTS: { kind: Kind; subs: number[] }[] = (['understand', 'translate'] as const).flatMap((kind) => [
  { kind, subs: [0, 1, 2, 3, 4, 5] },
  { kind, subs: [6, 7, 8, 9, 10] },
])

const hasPart = (items: ItemRow[], part: (typeof PARTS)[number]) =>
  part.subs.every((sub) =>
    Array.from({ length: SUBLEVEL_COPIES }, (_, copy) => copy)
      .every((copy) => items.some((i) => i.kind === part.kind && subOf(i) === sub && copyOf(i) === copy)))

type GeneratedItem = { sublevel: string; copy: number; sentence_text: string; meaning: string; parts?: { text: string; translation: string }[] }

async function buildPart(language: LearningLang, interfaceLanguage: InterfaceLang, part: (typeof PARTS)[number]) {
  const generated = await generateJson<GeneratedItem[]>(
    AI_MODELS.placementItems,
    placementItemsPrompt({ language, interfaceLanguage, kind: part.kind, sublevels: part.subs.map((s) => SUBLEVELS[s]), copies: SUBLEVEL_COPIES }),
    placementItemsSchema(part.kind, part.subs.map((s) => SUBLEVELS[s]), SUBLEVEL_COPIES)
  )
  const rows = generated
    .filter((g) => g.sentence_text?.trim() && g.meaning?.trim() && g.copy >= 0 && g.copy < SUBLEVEL_COPIES)
    .map((g) => ({ ...g, sub: SUBLEVELS.indexOf(g.sublevel as Sublevel), chunks: (g.parts ?? []).filter((p) => p?.text?.trim()).map((p) => ({ text: p.text.trim(), translation: p.translation?.trim() ?? '' })) }))
    .filter((g) => part.subs.includes(g.sub) && (part.kind === 'translate' || g.chunks.length >= 2))
    .map((g) => ({
      language,
      interface_language: interfaceLanguage,
      kind: part.kind,
      level: sublevelToLevel(g.sub),
      variant: BANK + g.copy * 2 + (g.sub % 2),
      sentence_text: g.sentence_text.trim(),
      translation: g.meaning.trim(),
      parts: part.kind === 'understand' ? g.chunks : [],
    }))
  // Keep what is already there (another request may have built it in parallel)
  const { error } = await createAdminClient()
    .from('placement_items')
    .upsert(rows, { onConflict: 'language,interface_language,kind,level,variant', ignoreDuplicates: true })
  if (error) console.error('[placement] bank insert failed:', error.message)
}

/** The bank for a language pair; missing parts are built by the AI */
async function ensureItems(language: LearningLang, interfaceLanguage: InterfaceLang): Promise<ItemRow[]> {
  const existing = await loadItems(language, interfaceLanguage)
  const missing = PARTS.filter((part) => !hasPart(existing, part))
  if (missing.length === 0) return existing
  await Promise.all(missing.map((part) => buildPart(language, interfaceLanguage, part)))
  return loadItems(language, interfaceLanguage)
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
    understand: SUBLEVELS.map((_, sub) => of('understand', sub)
      .map((r) => ({ id: r.id, sub, sentence_text: r.sentence_text, parts: chunksOf(r).map((p) => p.text) }))),
    translate: SUBLEVELS.map((_, sub) => of('translate', sub).map((r) => ({ id: r.id, sub, sentence_text: r.sentence_text }))),
  }
}

/** Step 2: did the student get the meaning of a translation sentence? */
export async function checkPlacementTranslation(opts: {
  language: LearningLang
  interfaceLanguage: InterfaceLang
  id: string
  text: string
}): Promise<boolean | null> {
  const { data } = await createAdminClient()
    .from('placement_items')
    .select(ITEM_FIELDS)
    .eq('id', opts.id)
    .eq('kind', 'translate')
    .maybeSingle()
  const item = data as ItemRow | null
  if (!item) return null
  const verdict = await generateJson<{ understood: boolean }>(
    AI_MODELS.placement,
    placementCheckPrompt({
      language: opts.language,
      interfaceLanguage: opts.interfaceLanguage,
      sentence: item.sentence_text,
      reference: item.translation,
      attempt: sanitizePromptText(opts.text, 1000),
    }),
    PLACEMENT_CHECK_SCHEMA
  )
  return !!verdict.understood
}

/** Grades a finished test, keeps the result and the revised "about me" */
export async function gradePlacement(
  supabase: SupabaseClient,
  opts: {
    userId: string
    language: LearningLang
    interfaceLanguage: InterfaceLang
    /** Step 1 in the order asked: how many parts the student marked as understood */
    answers: { id: string; understood: number; total: number }[]
    /** Step 2 in the order asked; text null = "I don't know"; right = the check's verdict */
    translations: { id: string; text: string | null; right: boolean }[]
    essay: string | null
  }
): Promise<PlacementResult> {
  const { userId, language, interfaceLanguage } = opts
  const ids = [...opts.answers.map((a) => a.id), ...opts.translations.map((t) => t.id)]
  const { data: itemRows } = await createAdminClient()
    .from('placement_items')
    .select(ITEM_FIELDS)
    .in('id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000'])
  const items = new Map(((itemRows ?? []) as ItemRow[]).map((i) => [i.id, i]))

  const asked = opts.answers.flatMap((a) => {
    const item = items.get(a.id)
    return item?.kind === 'understand' ? [{ item, understood: a.understood, total: a.total, right: isUnderstood(a.understood, a.total) }] : []
  })
  const translated = opts.translations.flatMap((t) => {
    const item = items.get(t.id)
    return item?.kind === 'translate' ? [{ item, text: t.text, right: !!t.text && t.right }] : []
  })

  const ladderResult = (results: boolean[], start?: number) => {
    const step = ladderStep(results, start)
    // An unfinished ladder (should not happen): the level it was checking, minus one
    return step.done ? step.sub : Math.max(0, step.sub - 1)
  }
  const understandSub = ladderResult(asked.map((a) => a.right))
  // Step 2 starts where step 1 ended; skipped = counts as step 1
  const translateSub = translated.length ? ladderResult(translated.map((t) => t.right), understandSub) : understandSub
  const understandingSub = combineSteps(understandSub, translateSub)

  const { data: profile } = await supabase.from('user_profiles').select('about_me').eq('id', userId).maybeSingle()
  const aboutMe = (profile?.about_me as string | null)?.trim() || null

  const graded = await generateJson<Omit<PlacementResult, 'level' | 'sublevel' | 'understanding_level' | 'understanding_sublevel' | 'steps'>>(
    AI_MODELS.placement,
    placementPrompt({
      language,
      interfaceLanguage,
      understanding: asked.map((a) => ({
        sublevel: SUBLEVELS[subOf(a.item)],
        sentence: a.item.sentence_text,
        meaning: a.item.translation,
        share: a.total ? a.understood / a.total : 0,
      })),
      translations: translated.map((t) => ({
        sublevel: SUBLEVELS[subOf(t.item)],
        sentence: t.item.sentence_text,
        reference: t.item.translation,
        attempt: t.text,
        right: t.right,
      })),
      understandingSublevel: SUBLEVELS[understandingSub],
      essay: opts.essay,
      aboutMe,
    }),
    PLACEMENT_SCHEMA
  )

  const about = graded.about_me?.trim().slice(0, 2000) || aboutMe || ''
  const writing: Level | null = opts.essay ? graded.writing_level : null
  const finalSub = combineSublevels(understandingSub, writing)
  const final: PlacementResult = {
    ...graded,
    writing_level: writing,
    understanding_level: sublevelToLevel(understandingSub),
    understanding_sublevel: SUBLEVELS[understandingSub],
    steps: { understand: SUBLEVELS[understandSub], translate: SUBLEVELS[translateSub] },
    level: sublevelToLevel(finalSub),
    sublevel: SUBLEVELS[finalSub],
    about_me: about,
  }

  const admin = createAdminClient()
  await admin.from('placement_results').insert({
    user_id: userId,
    language,
    interface_language: interfaceLanguage,
    level_estimate: final.level,
    // The answers are kept with the result, to review how a level was reached
    result: {
      ...final,
      answers: {
        understand: asked.map((a) => ({ id: a.item.id, sublevel: SUBLEVELS[subOf(a.item)], understood: a.understood, total: a.total, right: a.right })),
        translate: translated.map((t) => ({ id: t.item.id, sublevel: SUBLEVELS[subOf(t.item)], text: t.text, right: t.right })),
        essay: opts.essay,
      },
    },
  })
  if (about && about !== aboutMe) {
    await admin.from('user_profiles').update({ about_me: about }).eq('id', userId)
  }
  return final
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
