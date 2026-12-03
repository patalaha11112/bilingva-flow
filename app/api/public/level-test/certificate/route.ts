import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { parseBody } from '@/lib/server/validation'
import { CertificateBody, fail, openSession } from '@/lib/server/public-test'
import { newShareId } from '@/lib/public-test'

/** Name and email for a graded test → the public certificate link */
export async function POST(request: NextRequest) {
  try {
    const parsed = await parseBody(request, CertificateBody)
    if (parsed.error) return parsed.error
    const { session, name, email, consent } = parsed.data

    const row = await openSession(session)
    if (!row || row.status !== 'graded') return fail('expired', 410)

    const shareId = row.share_id ?? newShareId()
    const { error } = await createAdminClient().from('public_level_tests').update({
      name, email, consent, share_id: shareId, certified_at: new Date().toISOString(),
    }).eq('id', session)
    if (error) throw error
    return NextResponse.json({ shareId })
  } catch (err) {
    console.error('[public-test] certificate error:', err)
    return fail('generic', 500)
  }
}
