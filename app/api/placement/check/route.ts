import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { LIMITS, isAppAdmin } from '@/lib/server/access'
import { PlacementCheckBody, parseBody } from '@/lib/server/validation'
import { checkPlacementTranslation, placementsLastDay } from '@/lib/server/placement'

export const maxDuration = 60

/** Level test, step 2: is one translation right by its meaning? */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const parsed = await parseBody(request, PlacementCheckBody)
    if (parsed.error) return parsed.error
    const body = parsed.data

    // Checks belong to a test, so they share the test limit
    if (!(await isAppAdmin(user.id)) && (await placementsLastDay(supabase, user.id)) >= LIMITS.placementsPerDay) {
      return NextResponse.json({ error: 'Daily limit reached', code: 'limit_reached' }, { status: 429 })
    }

    const understood = await checkPlacementTranslation({
      language: body.language,
      interfaceLanguage: body.interface_language,
      id: body.id,
      text: body.text,
    })
    if (understood === null) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return NextResponse.json({ understood })
  } catch (err) {
    console.error('[placement] check error:', err)
    return NextResponse.json({ error: 'Check failed', code: 'ai_failed' }, { status: 502 })
  }
}
