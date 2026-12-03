import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { parseBody } from '@/lib/server/validation'
import { getPlacementTest } from '@/lib/server/placement'
import { StartBody, dayAgo, fail, perDayLimit, visitorHash } from '@/lib/server/public-test'
import { startDecision, validPair } from '@/lib/public-test'

// The first test of a language pair builds its sentence bank (up to a minute)
export const maxDuration = 120

/** Starts an open test: checks the limits, returns the session key and the sentences */
export async function POST(request: NextRequest) {
  try {
    const parsed = await parseBody(request, StartBody)
    if (parsed.error) return parsed.error
    const { language, interface_language, source } = parsed.data
    if (!validPair(language, interface_language)) return fail('invalid_pair', 400)

    const db = createAdminClient()
    const ipHash = visitorHash(request)
    const since = dayAgo()
    // A count without rows (head) hides errors such as a missing table, so one row is read
    const [mine, all] = await Promise.all([
      db.from('public_level_tests').select('id', { count: 'exact' }).eq('ip_hash', ipHash).gte('created_at', since).limit(1),
      db.from('public_level_tests').select('id', { count: 'exact' }).gte('created_at', since).limit(1),
    ])
    if (mine.error || all.error) throw mine.error ?? all.error
    const decision = startDecision(mine.count ?? 0, all.count ?? 0, perDayLimit())
    if (decision !== 'ok') return fail(decision, 429)

    const test = await getPlacementTest({ language, interfaceLanguage: interface_language })
    if ([...test.understand, ...test.translate].some((list) => list.length === 0)) return fail('unavailable', 503)

    const { data, error } = await db.from('public_level_tests')
      .insert({ ip_hash: ipHash, language, interface_language, source: source ?? null })
      .select('id').single()
    if (error) throw error
    return NextResponse.json({ session: data.id, test })
  } catch (err) {
    console.error('[public-test] start error:', err)
    return fail('unavailable', 503)
  }
}
