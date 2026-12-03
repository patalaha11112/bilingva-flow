import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { parseBody } from '@/lib/server/validation'
import { checkPlacementTranslation } from '@/lib/server/placement'
import { CheckBody, fail, openSession } from '@/lib/server/public-test'
import { PUBLIC_TEST_LIMITS } from '@/lib/public-test'

export const maxDuration = 60

/** Step 2 of an open test: one AI check of a translation, counted against the test */
export async function POST(request: NextRequest) {
  try {
    const parsed = await parseBody(request, CheckBody)
    if (parsed.error) return parsed.error
    const { session, id, text } = parsed.data

    const row = await openSession(session)
    if (!row || row.status !== 'started') return fail('expired', 410)
    if (row.checks >= PUBLIC_TEST_LIMITS.checksPerTest) return fail('limit_reached', 429)

    // Take one check (only if nobody took it in the meantime)
    const db = createAdminClient()
    const { data: taken } = await db.from('public_level_tests')
      .update({ checks: row.checks + 1 }).eq('id', session).eq('checks', row.checks).select('id')
    if (!taken?.length) return fail('limit_reached', 429)

    const verdict = await checkPlacementTranslation({ language: row.language, interfaceLanguage: row.interface_language, id, text })
    if (verdict === null) return fail('not_found', 404)
    // Kept on the server: the grade uses these, not what the browser sends
    await db.from('public_level_tests').update({ verdicts: { ...row.verdicts, [id]: verdict } }).eq('id', session)
    return NextResponse.json({ verdict })
  } catch (err) {
    console.error('[public-test] check error:', err)
    return fail('ai_failed', 502)
  }
}
