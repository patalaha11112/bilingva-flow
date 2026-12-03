import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ReportSeenBody, parseBody } from '@/lib/server/validation'

/** The "summary is ready" popup was shown for this report (interim or full): not again */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const parsed = await parseBody(request, ReportSeenBody)
    if (parsed.error) return parsed.error

    const { error } = await createAdminClient()
      .from('weekly_reports')
      .update({ popup_seen: parsed.data.kind })
      .eq('id', parsed.data.id)
      .eq('user_id', user.id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[report] seen error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
