// ============================================
// Who sees a campaign, and when. Pure functions (tests/campaigns.test.ts);
// the facts about each learner are loaded by lib/server/campaigns.ts.
// ============================================

export type Audience = {
  mode: 'all' | 'users' | 'filter'
  /** mode "users": exactly these people (admins included, handy for a test) */
  userIds?: string[]
  interfaceLangs?: string[]
  learningLangs?: string[]
  levels?: string[]
  /** Practised within the last N days */
  activeWithinDays?: number | null
  /** Has not practised for N days or more (never practised counts) */
  inactiveForDays?: number | null
  /** Signed up within the last N days */
  registeredWithinDays?: number | null
  /** Signed up N days ago or earlier */
  registeredBeforeDays?: number | null
  /** At least N days with practice in total */
  minActiveDays?: number | null
  /** Where they came from ("direct", "instagram", a site, "invite"…) */
  sources?: string[]
}

export type LearnerFacts = {
  id: string
  isAdmin: boolean
  createdAt: string
  interfaceLang: string | null
  learningLangs: string[]
  levels: string[]
  activeDays: number
  /** YYYY-MM-DD, null if never practised */
  lastActiveDay: string | null
  source: string | null
}

const DAY = 86_400_000
const daysSince = (iso: string, now: number) => (now - Date.parse(iso.length === 10 ? `${iso}T12:00:00Z` : iso)) / DAY
const any = (wanted: string[] | undefined, have: string[]) => !wanted?.length || wanted.some((w) => have.includes(w))

export function matchesAudience(f: LearnerFacts, a: Audience, now = Date.now()): boolean {
  if (a.mode === 'users') return !!a.userIds?.includes(f.id)
  // Broadcasts never go to the team
  if (f.isAdmin) return false
  if (a.mode === 'all') return true

  if (!any(a.interfaceLangs, f.interfaceLang ? [f.interfaceLang] : [])) return false
  if (!any(a.learningLangs, f.learningLangs)) return false
  if (!any(a.levels, f.levels)) return false
  if (a.sources?.length && !a.sources.includes(f.source ?? '—')) return false
  const idle = f.lastActiveDay ? daysSince(f.lastActiveDay, now) : Infinity
  if (a.activeWithinDays != null && !(idle <= a.activeWithinDays)) return false
  if (a.inactiveForDays != null && !(idle >= a.inactiveForDays)) return false
  const age = daysSince(f.createdAt, now)
  if (a.registeredWithinDays != null && !(age <= a.registeredWithinDays)) return false
  if (a.registeredBeforeDays != null && !(age >= a.registeredBeforeDays)) return false
  if (a.minActiveDays != null && f.activeDays < a.minActiveDays) return false
  return true
}

export type Schedule = { frequency: 'once' | 'daily' | 'every_n'; every_days: number; max_shows: number }
export type PastEvents = { shown: string[]; clicked: boolean; dismissedOnce: boolean }

/** Global rules: one offer a day at most, none in the learner's first day */
export const GLOBAL_GAP_HOURS = 24
export const NEW_USER_QUIET_HOURS = 24

/** May this learner see this campaign again now? */
export function scheduleAllows(s: Schedule, past: PastEvents, now = Date.now()): boolean {
  // Took the offer: done
  if (past.clicked) return false
  if (past.shown.length >= s.max_shows) return false
  if (past.shown.length === 0) return true
  if (s.frequency === 'once') return false
  const last = Math.max(...past.shown.map((d) => Date.parse(d)))
  const gapDays = s.frequency === 'daily' ? 20 / 24 : s.every_days - 4 / 24
  return now - last >= gapDays * DAY
}
