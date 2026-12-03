import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { parseBody } from '@/lib/server/validation'

const Body = z.object({ kind: z.enum(['clicked', 'dismissed']) })

/** The learner tapped the offer's button or closed it */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const id = z.string().uuid().parse((await params).id)
    const parsed = await parseBody(request, Body)
    if (parsed.error) return parsed.error
    const db = createAdminClient()
    // Only for an offer this learner was actually shown
    const { count } = await db.from('campaign_events').select('id', { count: 'exact', head: true })
      .eq('campaign_id', id).eq('user_id', user.id).eq('kind', 'shown')
    if (!count) return NextResponse.json({ error: 'Not shown' }, { status: 400 })
    await db.from('campaign_events').insert({ campaign_id: id, user_id: user.id, kind: parsed.data.kind })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[campaigns] event error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
