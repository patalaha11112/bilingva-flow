import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { AI_MODELS, generateJson } from '@/lib/server/ai'
import { PLACEMENT_ITEMS_SCHEMA, PLACEMENT_SCHEMA, placementItemsPrompt, placementPrompt } from '@/lib/server/prompts'
import { LEVELS } from '@/core/constants'
import type { InterfaceLang, LearningLang, Level } from '@/types/database'
import type { PlacementResult, PlacementTest } from '@/types/placement'
import { SUBLEVELS, SUBLEVEL_COPIES, combineSublevels, ladderStep, sublevelToLevel, type Sublevel } from '@/core/placement-ladder'

// ============================================
// Level test. The sentence bank (placement_items) is shared content, built by
// the AI once per language pair and kept. Step 1 is an adaptive ladder over
// sublevels (core/placement-ladder.ts); the level comes from it, the essay
// moves it by one sublevel at most. Results are written with the service role.
// ============================================

/**
 * Step 1 sentences are kept as kind 'understand', variants BANK..BANK+5:
 * variant = BANK + copy * 2 + plus, so a sublevel fits the existing table
 * (level A2 + plus = A2+). Rows of older banks (variants 0–3: tap the parts,
 * translations) are ignored; the new bank is built on the next test.
 * translation = the right meaning, parts = two wrong meanings.
 */
const BANK = 4

type ItemRow = {
  id: string
  kind: 'understand' | 'translate'
  level: Level
  variant: number
  sentence_text: string
  translation: string
  parts: unknown
}

const ITEM_FIELDS = 'id, kind, level, variant, sentence_text, translation, parts'

const subOf = (row: ItemRow) => LEVELS.indexOf(row.level) * 2 + ((row.variant - BANK) % 2)
const copyOf = (row: ItemRow) => Math.floor((row.variant - BANK) / 2)
const distractorsOf = (row: ItemRow) =>
  (Array.isArray(row.parts) ? row.parts : []).filter((p): p is string => typeof p === 'string' && !!p.trim())

async function loadItems(language: LearningLang, interfaceLanguage: InterfaceLang): Promise<ItemRow[]> {
  const { data } = await createAdminClient()
    .from('placement_items')
    .select(ITEM_FIELDS)
    .eq('language', language)
    .eq('interface_language', interfaceLanguage)
    .eq('kind', 'understand')
    .gte('variant', BANK)
  return ((data ?? []) as ItemRow[]).filter((r) => distractorsOf(r).length >= 2 && SUBLEVELS[subOf(r)])
}

function isComplete(items: ItemRow[]) {
  return SUBLEVELS.every((_, sub) =>
    Array.from({ length: SUBLEVEL_COPIES }, (_, copy) => copy)
      .every((copy) => items.some((i) => subOf(i) === sub && copyOf(i) === copy)))
}

type GeneratedItem = { sublevel: string; copy: number; sentence_text: string; meaning: string; wrong_meanings: string[] }

/** The bank for a language pair; built by the AI on first use */
async function ensureItems(language: LearningLang, interfaceLanguage: InterfaceLang): Promise<ItemRow[]> {
  const existing = await loadItems(language, interfaceLanguage)
  if (isComplete(existing)) return existing

  const generated = await generateJson<GeneratedItem[]>(
    AI_MODELS.placementItems,
    placementItemsPrompt({ language, interfaceLanguage }),
    PLACEMENT_ITEMS_SCHEMA
  )
  const rows = generated
    .filter((g) => g.sentence_text?.trim() && g.meaning?.trim() && g.copy >= 0 && g.copy < SUBLEVEL_COPIES)
    .map((g) => ({ ...g, sub: SUBLEVELS.indexOf(g.sublevel as Sublevel), wrong: (g.wrong_meanings ?? []).map((w) => w?.trim()).filter(Boolean) }))
    .filter((g) => g.sub >= 0 && g.wrong.length >= 2)
    .map((g) => ({
      language,
      interface_language: interfaceLanguage,
      kind: 'understand' as const,
      level: sublevelToLevel(g.sub),
      variant: BANK + g.copy * 2 + (g.sub % 2),
      sentence_text: g.sentence_text.trim(),
      translation: g.meaning.trim(),
      parts: g.wrong.slice(0, 2),
    }))
  // Keep what is already there (another request may have built it in parallel)
  await createAdminClient()
    .from('placement_items')
    .upsert(rows, { onConflict: 'language,interface_language,kind,level,variant', ignoreDuplicates: true })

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

/** Test for the user; a retake starts each sublevel with another sentence */
export async function getPlacementTest(
  supabase: SupabaseClient,
  opts: { userId: string; language: LearningLang; interfaceLanguage: InterfaceLang }
): Promise<PlacementTest> {
  const rows = await ensureItems(opts.language, opts.interfaceLanguage)
  const { count } = await supabase
    .from('placement_results')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', opts.userId)
    .eq('language', opts.language)
  const shift = (count ?? 0) % SUBLEVEL_COPIES

  return {
    items: SUBLEVELS.map((_, sub) =>
      rows
        .filter((r) => subOf(r) === sub)
        .sort((a, b) => ((copyOf(a) - shift + SUBLEVEL_COPIES) % SUBLEVEL_COPIES) - ((copyOf(b) - shift + SUBLEVEL_COPIES) % SUBLEVEL_COPIES))
        .map((r) => {
          const options = shuffle([r.translation, ...distractorsOf(r).slice(0, 2)])
          return { id: r.id, sub, sentence_text: r.sentence_text, options, answer: options.indexOf(r.translation) }
        })),
  }
}

/** Grades a finished test, keeps the result and the revised "about me" */
export async function gradePlacement(
  supabase: SupabaseClient,
  opts: {
    userId: string
    language: LearningLang
    interfaceLanguage: InterfaceLang
    /** In the order asked; choice = the meaning picked, null = "I don't know" */
    answers: { id: string; choice: string | null }[]
    essay: string | null
  }
): Promise<PlacementResult> {
  const { userId, language, interfaceLanguage } = opts
  const ids = opts.answers.map((a) => a.id)
  const { data: itemRows } = await createAdminClient()
    .from('placement_items')
    .select(ITEM_FIELDS)
    .in('id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000'])
  const items = new Map(((itemRows ?? []) as ItemRow[]).map((i) => [i.id, i]))

  const asked = opts.answers.flatMap((a) => {
    const item = items.get(a.id)
    return item ? [{ item, choice: a.choice, right: !!a.choice && a.choice.trim() === item.translation.trim() }] : []
  })
  const step = ladderStep(asked.map((a) => a.right))
  // An unfinished ladder (should not happen): the last level it was checking, minus one
  const understandingSub = step.done ? step.sub : Math.max(0, step.sub - 1)

  const { data: profile } = await supabase.from('user_profiles').select('about_me').eq('id', userId).maybeSingle()
  const aboutMe = (profile?.about_me as string | null)?.trim() || null

  const graded = await generateJson<Omit<PlacementResult, 'level' | 'sublevel' | 'understanding_level' | 'understanding_sublevel'>>(
    AI_MODELS.placement,
    placementPrompt({
      language,
      interfaceLanguage,
      understanding: asked.map((a) => ({
        sublevel: SUBLEVELS[subOf(a.item)],
        sentence: a.item.sentence_text,
        meaning: a.item.translation,
        choice: a.choice,
        right: a.right,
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
        understand: asked.map((a) => ({ id: a.item.id, sublevel: SUBLEVELS[subOf(a.item)], choice: a.choice, right: a.right })),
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
