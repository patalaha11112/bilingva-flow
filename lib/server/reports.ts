import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { AI_MODELS, generateJson } from '@/lib/server/ai'
import { WEEKLY_REPORT_SCHEMA, weeklyReportPrompt } from '@/lib/server/prompts'
import { addDays, localDate, weekStartOf } from '@/lib/server/activity'
import { loadSentences } from '@/lib/server/back-translation'
import { DAILY_GOALS } from '@/lib/daily-goals'
import { getCurrentFocus } from '@/lib/focus'
import type { InterfaceLang, LearningLang, Level } from '@/types/database'
import type { ReportContent, WeeklyReport, WeeklyStats } from '@/types/weekly-report'

// ============================================
// Weekly reports (Monday–Sunday, user's time zone): an interim one midweek,
// the full one on Sunday after the day's tasks or on Monday (ensureReports). Written with the
// service role; users can only read their reports.
// ============================================

/** Below this many checked pieces of work, the week gets stats only, no AI analysis */
const MIN_EVIDENCE = 2

const REPORT_FIELDS = 'id, week_start, level_set, level_estimate, report, stats, level_suggestion_answered'
const INTERIM_FIELDS = `${REPORT_FIELDS}, is_interim, through`
const POPUP_FIELDS = `${INTERIM_FIELDS}, popup_seen`

type ReportRow = {
  id: string; week_start: string; level_set: Level; level_estimate: Level | null
  report: (ReportContent & { insufficient?: boolean }) | null; stats: WeeklyStats; level_suggestion_answered: boolean
  is_interim?: boolean; through?: string | null; popup_seen?: 'interim' | 'full' | null
}

function toReport(row: ReportRow): WeeklyReport {
  const insufficient = !!row.report?.insufficient
  return {
    id: row.id,
    week_start: row.week_start,
    level_set: row.level_set,
    level_estimate: row.level_estimate,
    report: insufficient ? null : (row.report as ReportContent),
    stats: row.stats as WeeklyStats,
    level_suggestion_answered: row.level_suggestion_answered,
    interim: !!row.is_interim,
    through: row.through ?? null,
    popup_seen: row.popup_seen ?? null,
  }
}

export async function listReports(supabase: SupabaseClient, userId: string, language: LearningLang, limit = 12) {
  const { data } = await supabase
    .from('weekly_reports')
    .select((await hasPopupColumn()) ? POPUP_FIELDS : (await hasInterimColumns()) ? INTERIM_FIELDS : REPORT_FIELDS)
    .eq('user_id', userId)
    .eq('language', language)
    .order('week_start', { ascending: false })
    .limit(limit)
  return ((data ?? []) as unknown as ReportRow[]).map(toReport)
}

/** Patterns to practise: from the current focus (newest weekly review or level test) */
export async function getFocusHints(supabase: SupabaseClient, userId: string, language: LearningLang): Promise<string[]> {
  const focus = await getCurrentFocus(supabase, userId, language)
  return (focus?.areas ?? []).map((a) => a.prompt_hint).filter(Boolean).slice(0, 3)
}

type ReportOpts = { userId: string; language: LearningLang; interfaceLanguage: InterfaceLang; level: Level; tz: string }

/** Days since Monday: 0 = Monday … 6 = Sunday */
const weekday = (date: string) => Math.round((Date.parse(date) - Date.parse(weekStartOf(date))) / 86_400_000)

/**
 * Builds the reports that are due (the owner's schedule):
 * - an interim report for the current week from Wednesday (after that day's
 *   three tasks are done) through Saturday, once;
 * - the full report on Sunday once that day's tasks are done, or else on
 *   Monday for the week that ended. A full report replaces the interim one.
 */
export async function ensureReports(supabase: SupabaseClient, opts: ReportOpts) {
  const today = localDate(opts.tz)
  const thisMonday = weekStartOf(today)
  const lastMonday = addDays(thisMonday, -7)
  const interimReady = await hasInterimColumns()

  const [last, current, { data: todayRow }] = await Promise.all([
    existingKind(supabase, opts, lastMonday, interimReady),
    existingKind(supabase, opts, thisMonday, interimReady),
    supabase.from('user_daily_activity').select('sentences_done, back_translation_done, essay_done')
      .eq('user_id', opts.userId).eq('language', opts.language).eq('date', today).maybeSingle(),
  ])
  const todayComplete = !!todayRow && todayRow.sentences_done >= DAILY_GOALS.sentencesViewed
    && todayRow.back_translation_done && todayRow.essay_done

  // Last week: full, unless it already is
  if (last !== 'full') await buildReport(supabase, opts, lastMonday, addDays(lastMonday, 6), { interim: false, update: last === 'interim' })

  const day = weekday(today)
  if (day === 6 && todayComplete) {
    if (current !== 'full') await buildReport(supabase, opts, thisMonday, today, { interim: false, update: current === 'interim' })
  } else if (interimReady && current === 'none' && ((day === 2 && todayComplete) || (day >= 3 && day <= 5))) {
    await buildReport(supabase, opts, thisMonday, today, { interim: true, update: false })
  }
}

type Kind = 'none' | 'interim' | 'full'

async function existingKind(supabase: SupabaseClient, opts: ReportOpts, weekStart: string, interimReady: boolean): Promise<Kind> {
  const { data } = await supabase.from('weekly_reports').select(interimReady ? 'id, is_interim' : 'id')
    .eq('user_id', opts.userId).eq('language', opts.language).eq('week_start', weekStart).maybeSingle()
  if (!data) return 'none'
  return (data as { is_interim?: boolean }).is_interim ? 'interim' : 'full'
}

/** The interim columns exist once migration 20261202170000_interim_reports has run (cached when true) */
let interimColumns = false
/** popup_seen exists once migration 20261203090000_report_popup has run (cached when true) */
let popupColumn = false
export async function hasPopupColumn() {
  if (popupColumn) return true
  const { error } = await createAdminClient().from('weekly_reports').select('popup_seen').limit(1)
  popupColumn = !error
  return popupColumn
}

async function hasInterimColumns() {
  if (interimColumns) return true
  const { error } = await createAdminClient().from('weekly_reports').select('is_interim, through').limit(1)
  interimColumns = !error
  return interimColumns
}

/** Sums up Monday..`through` of one week, with the AI analysis when there is enough checked work */
async function buildReport(
  supabase: SupabaseClient,
  opts: ReportOpts,
  weekStart: string,
  through: string,
  mode: { interim: boolean; update: boolean }
) {
  const { userId, language, interfaceLanguage, level, tz } = opts
  const inWeek = (ts: string) => {
    const d = localDate(tz, new Date(ts))
    return d >= weekStart && d <= through
  }
  // Timestamps are filtered by the user's calendar day; fetch a margin for time zones
  const fromIso = `${addDays(weekStart, -1)}T00:00:00Z`
  const toIso = `${addDays(through, 2)}T00:00:00Z`

  const { data: activity } = await supabase
    .from('user_daily_activity')
    .select('date, sentences_done, back_translation_done, essay_done')
    .eq('user_id', userId)
    .eq('language', language)
    .gte('date', weekStart)
    .lte('date', through)
  const days = activity ?? []
  if (days.length === 0) return

  const [{ data: backRows }, { data: essayRows }, { count: setsCompleted }] = await Promise.all([
    supabase
      .from('back_translations')
      .select('sentence_id, back_text, back_at, ai_score, ai_feedback')
      .eq('user_id', userId)
      .eq('language', language)
      .gte('back_at', fromIso)
      .lt('back_at', toIso),
    supabase
      .from('user_essays')
      .select('topic, content, ai_score, ai_details, created_at')
      .eq('user_id', userId)
      .eq('language', language)
      .gte('created_at', fromIso)
      .lt('created_at', toIso),
    supabase
      .from('sentence_sets')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('language', language)
      .gte('completed_on', weekStart)
      .lte('completed_on', through),
  ])
  const backs = (backRows ?? []).filter((r) => r.back_at && inWeek(r.back_at))
  const essays = (essayRows ?? []).filter((r) => inWeek(r.created_at))

  const avg = (xs: (number | null)[]) => {
    const v = xs.filter((x): x is number => typeof x === 'number')
    return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null
  }
  const stats: WeeklyStats = {
    days_active: days.filter((d) => d.sentences_done > 0 || d.back_translation_done || d.essay_done).length,
    days_complete: days.filter((d) => d.sentences_done >= DAILY_GOALS.sentencesViewed && d.back_translation_done && d.essay_done).length,
    sentences_viewed: days.reduce((sum, d) => sum + (d.sentences_done ?? 0), 0),
    sets_completed: setsCompleted ?? 0,
    back_translations: backs.length,
    back_translation_avg: avg(backs.map((b) => b.ai_score)),
    essays: essays.length,
    essay_avg: avg(essays.map((e) => e.ai_score)),
  }

  const enough = backs.length + essays.length >= MIN_EVIDENCE
  // An interim report is only worth showing with something to analyse
  if (mode.interim && (!enough || stats.days_active < 2)) return

  let report: ReportContent | { insufficient: true } = { insufficient: true }
  let levelEstimate: Level | null = null

  if (enough) {
    const originals = await loadSentences(supabase, backs.map((b) => b.sentence_id))
    const previous = await supabase
      .from('weekly_reports')
      .select('report')
      .eq('user_id', userId)
      .eq('language', language)
      .eq('week_start', addDays(weekStart, -7))
      .maybeSingle()
    const previousFocus = ((previous.data?.report as ReportContent | null)?.focus_areas ?? []).map((f) => f.title)

    try {
      const content = await generateJson<ReportContent>(
        AI_MODELS.weeklyReport,
        weeklyReportPrompt({
          language,
          interfaceLanguage,
          levelSet: level,
          stats: { ...stats },
          backTranslations: backs.slice(0, 20).map((b) => ({
            original: originals.get(b.sentence_id)?.sentence_text ?? '',
            attempt: b.back_text ?? '',
            score: b.ai_score ?? 0,
            corrections: (b.ai_feedback as { corrections?: { yours: string; better: string; why: string }[] } | null)?.corrections ?? [],
          })),
          essays: essays.slice(0, 7).map((e) => ({
            topic: e.topic,
            excerpt: String(e.content).slice(0, 400),
            score: e.ai_score,
            improvements: (e.ai_details as { improvements?: { original: string; better: string; why: string }[] } | null)?.improvements ?? [],
          })),
          previousFocus,
          interim: mode.interim ? { daysLeft: 6 - weekday(through) } : undefined,
        }),
        WEEKLY_REPORT_SCHEMA,
        // Light models misjudge strengths: only the full flash model as a fallback, else retry on the next visit
        { fallback: ['gemini-2.5-flash'] }
      )
      report = content
      levelEstimate = content.level_estimate
    } catch (err) {
      // No report rather than a half one: the next visit tries again
      console.error('[report] AI error:', err)
      return
    }
  }

  const fields = {
    interface_language: interfaceLanguage,
    level_set: level,
    level_estimate: levelEstimate,
    report,
    stats,
    ...((await hasInterimColumns()) ? { is_interim: mode.interim, through } : {}),
  }
  const admin = createAdminClient()
  const { error } = mode.update
    ? await admin.from('weekly_reports').update(fields)
        .eq('user_id', userId).eq('language', language).eq('week_start', weekStart)
    : await admin.from('weekly_reports').insert({ user_id: userId, language, week_start: weekStart, ...fields })
  // 23505: built in parallel by another request
  if (error && error.code !== '23505') console.error('[report] save error:', error.message)
}
