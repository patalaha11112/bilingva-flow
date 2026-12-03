import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { parseBody } from '@/lib/server/validation'
import { logError } from '@/lib/server/errors'
import { visitorHash } from '@/lib/server/public-test'
import { ERROR_LIMITS, isNoise } from '@/lib/errors'

/** Errors one browser may report in an hour (a broken page can fire many) */
const PER_HOUR = 30

const Report = z.object({
  kind: z.enum(['js', 'promise', 'render', 'api', 'network']),
  message: z.string().trim().min(1).max(ERROR_LIMITS.message),
  stack: z.string().max(ERROR_LIMITS.stack).nullish(),
  path: z.string().max(ERROR_LIMITS.path).nullish(),
  context: z.record(z.union([z.string().max(300), z.number(), z.boolean(), z.null()])).nullish(),
})

/** An error a learner or a visitor ran into in the browser */
export async function POST(request: NextRequest) {
  const parsed = await parseBody(request, Report)
  if (parsed.error) return parsed.error
  const r = parsed.data
  if (isNoise(r.message, r.stack)) return new NextResponse(null, { status: 204 })

  const ipHash = visitorHash(request)
  const { count } = await createAdminClient().from('app_errors').select('id', { count: 'exact' })
    .eq('ip_hash', ipHash).gte('created_at', new Date(Date.now() - 3_600_000).toISOString()).limit(1)
  if ((count ?? 0) >= PER_HOUR) return new NextResponse(null, { status: 204 })

  // Who it was, when signed in (visitors of the site stay anonymous)
  let userId: string | null = null
  try {
    const { data: { user } } = await (await createClient()).auth.getUser()
    userId = user?.id ?? null
  } catch { /* no session */ }

  await logError({
    source: 'client',
    kind: r.kind,
    message: r.message,
    stack: r.stack ?? null,
    path: r.path ?? null,
    userId,
    ipHash,
    userAgent: request.headers.get('user-agent'),
    context: r.context ?? null,
  })
  return new NextResponse(null, { status: 204 })
}
