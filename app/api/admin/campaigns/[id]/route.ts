import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin } from '@/lib/server/admin-guard'
import { parseBody } from '@/lib/server/validation'
import { CAMPAIGN_FIELDS } from '@/lib/server/campaigns'
import { CampaignSchema } from '@/lib/server/campaign-schema'

type Ctx = { params: Promise<{ id: string }> }
const Id = z.string().uuid()

export async function GET(_request: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin()
  if (guard.error) return guard.error
  const id = Id.safeParse((await params).id)
  if (!id.success) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const { data } = await createAdminClient().from('campaigns').select(CAMPAIGN_FIELDS).eq('id', id.data).maybeSingle()
  return data ? NextResponse.json({ campaign: data }) : NextResponse.json({ error: 'Not found' }, { status: 404 })
}

/** Full update, or just { active } to switch it on or off */
export async function PATCH(request: NextRequest, { params }: Ctx) {
  try {
    const guard = await requireAdmin()
    if (guard.error) return guard.error
    const id = Id.parse((await params).id)
    const parsed = await parseBody(request, CampaignSchema.partial())
    if (parsed.error) return parsed.error
    const { error } = await createAdminClient().from('campaigns')
      .update({ ...parsed.data, updated_at: new Date().toISOString() }).eq('id', id)
    if (error) throw error
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[admin/campaigns] update error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}

export async function DELETE(_request: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin()
  if (guard.error) return guard.error
  const id = Id.parse((await params).id)
  const { error } = await createAdminClient().from('campaigns').delete().eq('id', id)
  return error ? NextResponse.json({ error: error.message }, { status: 500 }) : NextResponse.json({ ok: true })
}
