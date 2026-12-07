import type { SignupSource } from '@/lib/signup-source'

// Admin panel: one learner in detail

export type TimelineEvent =
  | { kind: 'registered'; at: string }
  | { kind: 'level_test'; at: string; language: string; level: string }
  | { kind: 'day'; at: string; sentences: number; backT: boolean; essay: boolean; full: boolean }
  | { kind: 'essay'; at: string; score: number | null; words: number; bonus: boolean; topic: string }
  | { kind: 'back_t'; at: string; score: number | null; text: string }
  | { kind: 'report'; at: string; interim: boolean; level: string | null }
  | { kind: 'support'; at: string; author: 'user' | 'admin'; text: string }

export interface AdminNote {
  id: string
  body: string
  author: string
  created_at: string
}

export interface AdminUserDetail {
  id: string
  email: string
  provider: string
  isAdmin: boolean
  createdAt: string
  lastSignInAt: string | null
  lastSeenAt: string | null
  interfaceLanguage: string | null
  aboutMe: string | null
  goal: string | null
  /** From settings: 'male' | 'female', null when not said */
  gender: 'male' | 'female' | null
  birthYear: number | null
  birthMonth: number | null
  /** Full years, from birthYear/birthMonth */
  age: number | null
  source: SignupSource | null
  languages: { language: string; level: string; active: boolean }[]
  totals: { activeDays: number; fullDays: number; sentencesOpened: number; sentencesUnderstood: number; backT: number; backTAvg: number | null; essays: number; essayAvg: number | null }
  support: { status: 'open' | 'closed'; tag: string | null; unread: boolean; messages: number } | null
  /** Newest first */
  timeline: TimelineEvent[]
  notes: AdminNote[]
}
