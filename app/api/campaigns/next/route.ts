import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { nextOffer } from '@/lib/server/campaigns'

/** The offer to show this learner now, if any (logged as shown) */
export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    return NextResponse.json({ offer: await nextOffer(user.id) })
  } catch (err) {
    // Before migration 20261203190000_campaigns, or anything else: simply no offer
    console.error('[campaigns] next error:', err)
    return NextResponse.json({ offer: null })
  }
}
