import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { parseBody, BackTForwardEditBody } from '@/lib/server/validation'
import { localDate } from '@/lib/server/activity'
import { checkForwardMeaning } from '@/lib/server/forward-check'
import type { InterfaceLang, LearningLang } from '@/types/database'

/** Step 1, changed: the saved translation may be edited on the day it was written (step 2 opens the next day) */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { id } = await params
    const parsed = await parseBody(request, BackTForwardEditBody)
    if (parsed.error) return parsed.error
    const { text, tz, force } = parsed.data

    // RLS: only the user's own rows are visible
    const { data: row } = await supabase
      .from('back_translations')
      .select('id, sentence_id, language, interface_language, forward_date, back_text')
      .eq('id', id)
      .maybeSingle()
    if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    if (row.back_text || row.forward_date !== localDate(tz)) {
      return NextResponse.json({ error: 'Locked', code: 'locked' }, { status: 409 })
    }

    if (!force) {
      const issue = await checkForwardMeaning(supabase, {
        userId: user.id,
        sentenceId: row.sentence_id,
        language: row.language as LearningLang,
        interfaceLanguage: row.interface_language as InterfaceLang,
        text,
      })
      if (issue) return NextResponse.json({ check: issue })
    }

    const { data: saved, error } = await createAdminClient()
      .from('back_translations')
      .update({ forward_text: text })
      .eq('id', id)
      .eq('user_id', user.id)
      .select('id, forward_text, forward_date')
      .single()
    if (error) {
      console.error('[back-t] forward edit error:', error.message)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    return NextResponse.json(saved)
  } catch (err) {
    console.error('[back-t] forward edit error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
