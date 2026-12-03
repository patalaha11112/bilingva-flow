import { createAdminClient } from '@/lib/supabase/admin'
import { ERROR_LIMITS, errorFingerprint, type ErrorSource } from '@/lib/errors'

// ============================================
// Writes an error to the admin panel's log (public.app_errors). Never throws:
// a failing log must not turn into a second error for the user.
// ============================================

export type ErrorEntry = {
  source: ErrorSource
  kind: string
  message: string
  stack?: string | null
  path?: string | null
  userId?: string | null
  ipHash?: string | null
  userAgent?: string | null
  /** Technical details only (model, status, route), never what the person wrote */
  context?: Record<string, unknown> | null
}

/** Days an error is kept */
const KEEP_DAYS = 30

export async function logError(e: ErrorEntry): Promise<void> {
  try {
    const db = createAdminClient()
    const { error } = await db.from('app_errors').insert({
      source: e.source,
      kind: e.kind.slice(0, 40),
      fingerprint: errorFingerprint(e.source, e.kind, e.message, e.path),
      message: e.message.slice(0, ERROR_LIMITS.message) || '(no message)',
      stack: e.stack?.slice(0, ERROR_LIMITS.stack) ?? null,
      path: e.path?.slice(0, ERROR_LIMITS.path) ?? null,
      user_id: e.userId ?? null,
      ip_hash: e.ipHash ?? null,
      user_agent: e.userAgent?.slice(0, ERROR_LIMITS.userAgent) ?? null,
      context: e.context ?? null,
    })
    if (error) console.error('[errors] log failed:', error.message)
    // Now and then, drop what is older than KEEP_DAYS
    if (Math.random() < 0.02) {
      await db.from('app_errors').delete().lt('created_at', new Date(Date.now() - KEEP_DAYS * 86_400_000).toISOString())
    }
  } catch (err) {
    console.error('[errors] log failed:', err instanceof Error ? err.message : err)
  }
}

export const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err))
export const errorStack = (err: unknown) => (err instanceof Error ? err.stack ?? null : null)
