import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { parseBody } from '@/lib/server/validation'
import { scorePlacement } from '@/lib/server/placement'
import { GradeBody, fail, openSession } from '@/lib/server/public-test'
import type { TranslationVerdict } from '@/core/placement-ladder'

export const maxDuration = 60

/** The end of an open test: one AI grading, once per test */
export async function POST(request: NextRequest) {
  const parsed = await parseBody(request, GradeBody)
  if (parsed.error) return parsed.error
  const { session, answers, translations, essay } = parsed.data
  const db = createAdminClient()

  const row = await openSession(session)
  if (!row) return fail('expired', 410)
  if (row.status === 'graded') {
    const { data } = await db.from('public_level_tests').select('result').eq('id', session).single()
    return NextResponse.json(data?.result ?? null)
  }

  // Claim the grading, so a double click can't spend two AI calls
  const { data: claimed } = await db.from('public_level_tests')
    .update({ status: 'grading' }).eq('id', session).eq('status', 'started').select('id')
  if (!claimed?.length) return fail('busy', 409)

  try {
    const { result, record } = await scorePlacement({
      language: row.language,
      interfaceLanguage: row.interface_language,
      answers,
      // Verdicts from our own checks; a translation never checked counts as "don't know"
      translations: translations.map((t) => ({
        id: t.id,
        text: t.text,
        verdict: (t.text && (row.verdicts[t.id] as TranslationVerdict)) || 'none',
      })),
      essay,
      aboutMe: null,
    })
    await db.from('public_level_tests').update({
      status: 'graded', level: result.level, sublevel: result.sublevel, result: record, graded_at: new Date().toISOString(),
    }).eq('id', session)
    return NextResponse.json(result)
  } catch (err) {
    console.error('[public-test] grade error:', err)
    await db.from('public_level_tests').update({ status: 'started' }).eq('id', session)
    return fail('ai_failed', 502)
  }
}
