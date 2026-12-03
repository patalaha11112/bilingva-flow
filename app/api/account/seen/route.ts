import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

const EVERY_MS = 5 * 60_000

/** The learner opened the app: remember when (for the admin stats), at most every 5 minutes */
export async function POST() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const now = new Date()
    const { error } = await createAdminClient()
      .from('user_profiles')
      .update({ last_seen_at: now.toISOString() })
      .eq('id', user.id)
      .or(`last_seen_at.is.null,last_seen_at.lt.${new Date(now.getTime() - EVERY_MS).toISOString()}`)
    // Before migration 20261203120000_last_seen the column is missing: nothing to record
    if (error) console.error('[seen] update error:', error.message)
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[seen] error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
