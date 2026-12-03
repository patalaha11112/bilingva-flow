import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

const EVERY_MS = 5 * 60_000

const text = z.string().max(300).optional()
const Body = z.object({
  source: z.object({
    utm_source: text, utm_medium: text, utm_campaign: text, referrer: text, landing: text,
    at: z.string().max(40),
  }).nullable().optional(),
}).catch({})

/**
 * The learner opened the app: remember when (at most every 5 minutes), and
 * on the first time, where they originally came from. For the admin panel.
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { source } = Body.parse(await request.json().catch(() => ({})))
    const admin = createAdminClient()
    const now = new Date()
    const { error } = await admin
      .from('user_profiles')
      .update({ last_seen_at: now.toISOString() })
      .eq('id', user.id)
      .or(`last_seen_at.is.null,last_seen_at.lt.${new Date(now.getTime() - EVERY_MS).toISOString()}`)
    if (error) console.error('[seen] update error:', error.message)

    // First touch wins: never overwritten (before migration 20261203150000_crm the column is missing)
    if (source) {
      const { error: srcError } = await admin.from('user_profiles').update({ signup_source: source })
        .eq('id', user.id).is('signup_source', null)
      if (srcError && !/signup_source/.test(srcError.message)) console.error('[seen] source error:', srcError.message)
    }
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[seen] error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
