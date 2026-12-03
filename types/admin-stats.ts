// Admin stats page: shapes shared by the API and the page

export interface AdminUserRow {
  id: string
  email: string
  provider: string
  isAdmin: boolean
  createdAt: string
  lastSignInAt: string | null
  /** Last time the app was opened (null before migration 20261203120000_last_seen) */
  lastSeenAt: string | null
  /** utm_source, else the referring site, else "direct"; null when not recorded (before the CRM) */
  source: string | null
  interfaceLanguage: string | null
  aboutMe: boolean
  languages: { language: string; level: string; active: boolean }[]
  levelTests: number
  activeDays: number
  fullDays: number
  firstActiveDay: string | null
  lastActiveDay: string | null
  sentencesOpened: number
  sentencesUnderstood: number
  backTDone: number
  backTAvg: number | null
  essays: number
  essayAvg: number | null
}

export interface AdminFunnel {
  registered: number
  levelTest: number
  openedSentence: number
  backT: number
  essay: number
  fullDay: number
  returned: number
}

export interface AdminStats {
  /** Learners only (admins left out) */
  totals: { users: number; new7d: number; activeToday: number; active7d: number }
  funnel: AdminFunnel
  /** AI requests, estimated from what was saved (retries and failures not counted) */
  ai: { today: number; last7d: number }
  /** Learners by where they came from */
  sources: { source: string; users: number }[]
  /** Conversations with an unread learner message */
  supportUnread: number
  users: AdminUserRow[]
}
