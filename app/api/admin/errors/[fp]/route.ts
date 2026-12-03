import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin } from '@/lib/server/admin-guard'
import { parseBody } from '@/lib/server/validation'
import { dbErrorResponse } from '@/lib/server/site-admin'

type Ctx = { params: Promise<{ fp: string }> }
const Fp = z.string().regex(/^[a-z]+-[a-z_]+-[0-9a-f]{8}$/)

/** The latest occurrences of one error, with who ran into it */
export async function GET(_request: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin()
  if (guard.error) return guard.error
  const fp = Fp.safeParse((await params).fp)
  if (!fp.success) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const db = createAdminClient()
  const { data, error } = await db.from('app_errors')
    .select('id, created_at, source, kind, message, stack, path, user_id, user_agent, context, resolved_at')
    .eq('fingerprint', fp.data).order('created_at', { ascending: false }).limit(100)
  if (error) return dbErrorResponse(error, 'error read')

  const ids = [...new Set((data ?? []).map((r) => r.user_id).filter(Boolean))].slice(0, 30) as string[]
  const emails = new Map<string, string | null>()
  await Promise.all(ids.map(async (id) => emails.set(id, (await db.auth.admin.getUserById(id)).data.user?.email ?? null)))
  return NextResponse.json({
    occurrences: (data ?? []).map((r) => ({ ...r, email: r.user_id ? emails.get(r.user_id) ?? null : null })),
  })
}

/** { resolved: true } marks it as fixed (a new occurrence reopens it); false reopens it now */
export async function PATCH(request: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin()
  if (guard.error) return guard.error
  const fp = Fp.safeParse((await params).fp)
  if (!fp.success) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const parsed = await parseBody(request, z.object({ resolved: z.boolean() }))
  if (parsed.error) return parsed.error
  const db = createAdminClient()
  const { error } = parsed.data.resolved
    ? await db.from('app_errors').update({ resolved_at: new Date().toISOString() }).eq('fingerprint', fp.data).is('resolved_at', null)
    : await db.from('app_errors').update({ resolved_at: null }).eq('fingerprint', fp.data)
  if (error) return dbErrorResponse(error, 'error resolve')
  return NextResponse.json({ ok: true })
}
