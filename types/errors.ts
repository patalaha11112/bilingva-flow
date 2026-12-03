import type { ErrorSource } from '@/lib/errors'

/** One kind of error in the admin list (all occurrences with the same fingerprint) */
export type ErrorGroup = {
  fingerprint: string
  source: ErrorSource
  kind: string
  message: string
  paths: string[]
  count: number
  users: number
  first: string
  last: string
  /** Occurrences not marked as fixed */
  open: number
}

export type ErrorOccurrence = {
  id: string
  created_at: string
  source: ErrorSource
  kind: string
  message: string
  stack: string | null
  path: string | null
  user_id: string | null
  email: string | null
  user_agent: string | null
  context: Record<string, unknown> | null
  resolved_at: string | null
}
