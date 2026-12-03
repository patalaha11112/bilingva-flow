import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin } from '@/lib/server/admin-guard'
import { parseBody } from '@/lib/server/validation'
import { CAMPAIGN_FIELDS } from '@/lib/server/campaigns'
import { CampaignSchema } from '@/lib/server/campaign-schema'
import type { Campaign, CampaignWithStats } from '@/types/campaign'

/** All campaigns, newest first, with how many learners saw, tapped and closed each */
export async function GET() {
  try {
    const guard = await requireAdmin()
    if (guard.error) return guard.error
    const db = createAdminClient()
    const [{ data: campaigns, error }, { data: events }] = await Promise.all([
      db.from('campaigns').select(`${CAMPAIGN_FIELDS}, created_at`).order('created_at', { ascending: false }),
      db.from('campaign_events').select('campaign_id, user_id, kind').limit(50_000),
    ])
    if (error) throw error
    const sets = new Map<string, Record<'shown' | 'clicked' | 'dismissed', Set<string>>>()
    for (const e of events ?? []) {
      const s = sets.get(e.campaign_id) ?? { shown: new Set(), clicked: new Set(), dismissed: new Set() }
      s[e.kind as 'shown'].add(e.user_id)
      sets.set(e.campaign_id, s)
    }
    const list: CampaignWithStats[] = ((campaigns ?? []) as (Campaign & { created_at: string })[]).map((c) => {
      const s = sets.get(c.id)
      return { ...c, stats: { shown: s?.shown.size ?? 0, clicked: s?.clicked.size ?? 0, dismissed: s?.dismissed.size ?? 0 } }
    })
    return NextResponse.json({ campaigns: list })
  } catch (err) {
    console.error('[admin/campaigns] list error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const guard = await requireAdmin()
    if (guard.error) return guard.error
    const parsed = await parseBody(request, CampaignSchema)
    if (parsed.error) return parsed.error
    const { data, error } = await createAdminClient().from('campaigns')
      .insert({ ...parsed.data, created_by: guard.adminId }).select('id').single()
    if (error) throw error
    return NextResponse.json({ id: data.id })
  } catch (err) {
    console.error('[admin/campaigns] create error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
