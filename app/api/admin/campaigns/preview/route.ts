import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdmin } from '@/lib/server/admin-guard'
import { parseBody } from '@/lib/server/validation'
import { loadFacts } from '@/lib/server/campaigns'
import { AudienceSchema } from '@/lib/server/campaign-schema'
import { matchesAudience } from '@/lib/campaign-audience'

/** How many learners an audience reaches, and a few of them */
export async function POST(request: NextRequest) {
  try {
    const guard = await requireAdmin()
    if (guard.error) return guard.error
    const parsed = await parseBody(request, z.object({ audience: AudienceSchema }))
    if (parsed.error) return parsed.error
    const { facts, emails } = await loadFacts()
    const hits = facts.filter((f) => matchesAudience(f, parsed.data.audience))
    return NextResponse.json({ count: hits.length, sample: hits.slice(0, 8).map((f) => emails.get(f.id) ?? '') })
  } catch (err) {
    console.error('[admin/campaigns] preview error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
