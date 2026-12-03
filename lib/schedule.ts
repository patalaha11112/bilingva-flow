// ============================================
// Pure decisions behind the daily path, kept apart from the database so they
// can be tested (tests/schedule.test.ts).
// ============================================

/**
 * The set on a new day: understood sentences leave, the rest stay (with their
 * progress) and only the missing ones are added. Nothing understood → the
 * same set stays (no new one).
 */
export function planNewDay(rows: { sentence_id: string; all_understood: boolean }[]): { roll: boolean; stay: string[] } {
  const stay = rows.filter((r) => !r.all_understood).map((r) => r.sentence_id)
  return { roll: stay.length < rows.length, stay }
}

/** How many new sentences a set needs: up to the set size, within today's limit */
export function missingSentences(stay: number, setSize: number, remainingToday: number): number {
  return Math.min(Math.max(0, setSize - stay), remainingToday)
}

export type ReportKind = 'none' | 'interim' | 'full'

/**
 * Which weekly reports to build now (the owner's schedule):
 * - last week: the full report, unless it already is one;
 * - Sunday (6) with the day's tasks done: the full report for this week;
 * - interim for this week, once: Wednesday (2) after the day's tasks, or any day Thursday–Saturday.
 * `weekday`: 0 = Monday … 6 = Sunday.
 */
export function reportsDue(opts: { weekday: number; todayComplete: boolean; last: ReportKind; current: ReportKind; interimReady: boolean }) {
  const { weekday, todayComplete, last, current, interimReady } = opts
  const lastWeek: 'full' | null = last !== 'full' ? 'full' : null
  let thisWeek: 'full' | 'interim' | null = null
  if (weekday === 6 && todayComplete) {
    if (current !== 'full') thisWeek = 'full'
  } else if (interimReady && current === 'none' && ((weekday === 2 && todayComplete) || (weekday >= 3 && weekday <= 5))) {
    thisWeek = 'interim'
  }
  return { lastWeek, thisWeek }
}
