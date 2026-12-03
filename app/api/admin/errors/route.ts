import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin } from '@/lib/server/admin-guard'
import { dbErrorResponse } from '@/lib/server/site-admin'
import type { ErrorGroup } from '@/types/errors'
import type { ErrorSource } from '@/lib/errors'

const Query = z.object({
  days: z.coerce.number().int().refine((d) => [1, 7, 30].includes(d)).catch(7),
  status: z.enum(['open', 'all']).catch('open'),
})

type Row = { created_at: string; source: ErrorSource; kind: string; fingerprint: string; message: string; path: string | null; user_id: string | null; resolved_at: string | null }

/** Errors of the last days, grouped: how often, for how many people, when, still open or fixed */
export async function GET(request: NextRequest) {
  const guard = await requireAdmin()
  if (guard.error) return guard.error
  const { days, status } = Query.parse(Object.fromEntries(request.nextUrl.searchParams))
  const { data, error } = await createAdminClient().from('app_errors')
    .select('created_at, source, kind, fingerprint, message, path, user_id, resolved_at')
    .gte('created_at', new Date(Date.now() - days * 86_400_000).toISOString())
    .order('created_at', { ascending: false })
    .limit(5000)
  if (error) return dbErrorResponse(error, 'errors list')

  const groups = new Map<string, ErrorGroup & { userSet: Set<string>; pathSet: Set<string> }>()
  for (const r of (data ?? []) as Row[]) {
    let g = groups.get(r.fingerprint)
    if (!g) {
      // Rows come newest first: the first one gives the latest message
      g = { fingerprint: r.fingerprint, source: r.source, kind: r.kind, message: r.message, paths: [], count: 0, users: 0, first: r.created_at, last: r.created_at, open: 0, userSet: new Set(), pathSet: new Set() }
      groups.set(r.fingerprint, g)
    }
    g.count++
    g.first = r.created_at
    if (!r.resolved_at) g.open++
    if (r.user_id) g.userSet.add(r.user_id)
    if (r.path) g.pathSet.add(r.path.split('?')[0])
  }
  const list: ErrorGroup[] = [...groups.values()]
    .filter((g) => status === 'all' || g.open > 0)
    .map(({ userSet, pathSet, ...g }) => ({ ...g, users: userSet.size, paths: [...pathSet].slice(0, 3) }))
  return NextResponse.json({ groups: list, total: data?.length ?? 0 })
}
