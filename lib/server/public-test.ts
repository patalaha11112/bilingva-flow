import { createHmac } from 'crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { INTERFACE_LANG_CODES, LEARNING_LANG_CODES } from '@/lib/languages'
import { PUBLIC_TEST_LIMITS } from '@/lib/public-test'
import type { InterfaceLang, LearningLang } from '@/types/database'

// ============================================
// Server side of the site's open level test: who is asking (a hashed IP,
// never the IP itself), the session row, request shapes.
// ============================================

const learningLang = z.enum(LEARNING_LANG_CODES as [LearningLang, ...LearningLang[]])
const interfaceLang = z.enum(INTERFACE_LANG_CODES as [InterfaceLang, ...InterfaceLang[]])
const session = z.string().uuid()

export const StartBody = z.object({
  language: learningLang,
  interface_language: interfaceLang,
  /** Where the visitor came from (utm, referrer), as the app keeps it */
  source: z.record(z.string().max(500)).nullish(),
})

export const CheckBody = z.object({ session, id: z.string().uuid(), text: z.string().trim().min(1).max(1000) })

export const GradeBody = z.object({
  session,
  answers: z.array(z.object({
    id: z.string().uuid(),
    understood: z.number().int().min(0).max(20),
    total: z.number().int().min(1).max(20),
  })).max(30),
  translations: z.array(z.object({
    id: z.string().uuid(),
    text: z.string().trim().max(1000).nullable().transform((v) => v || null),
  })).max(PUBLIC_TEST_LIMITS.checksPerTest + 2),
  essay: z.string().trim().max(4000).nullable().transform((v) => v || null),
})

export const CertificateBody = z.object({
  session,
  name: z.string().trim().min(1).max(60).transform((v) => v.replace(/\s+/g, ' ')),
  email: z.string().trim().toLowerCase().email().max(254),
  consent: z.boolean(),
})

/** The visitor, as a keyed hash of their IP (nothing personal is stored) */
export function visitorHash(request: NextRequest): string {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown'
  const key = process.env.PUBLIC_TEST_SALT || process.env.SUPABASE_SERVICE_ROLE_KEY || 'bilingva'
  return createHmac('sha256', key).update(ip).digest('hex').slice(0, 32)
}

export const perDayLimit = () => Number(process.env.PUBLIC_TESTS_PER_DAY) || PUBLIC_TEST_LIMITS.perDay

export const dayAgo = () => new Date(Date.now() - 86_400_000).toISOString()

export type TestRow = {
  id: string
  language: LearningLang
  interface_language: InterfaceLang
  checks: number
  verdicts: Record<string, string>
  status: 'started' | 'grading' | 'graded'
  level: string | null
  sublevel: string | null
  share_id: string | null
  created_at: string
}

/** A running test of this visitor's browser, if it is still open */
export async function openSession(id: string): Promise<TestRow | null> {
  const { data } = await createAdminClient()
    .from('public_level_tests')
    .select('id, language, interface_language, checks, verdicts, status, level, sublevel, share_id, created_at')
    .eq('id', id)
    .maybeSingle()
  const row = data as TestRow | null
  if (!row) return null
  const age = Date.now() - new Date(row.created_at).getTime()
  return age < PUBLIC_TEST_LIMITS.sessionHours * 3_600_000 || row.status === 'graded' ? row : null
}

export const fail = (code: string, status: number) => NextResponse.json({ error: code, code }, { status })
