import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { uploadImage } from '@/lib/server/support'

/** A screenshot for the learner's next support message (form field "file") */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const file = (await request.formData()).get('file')
    if (!(file instanceof File)) return NextResponse.json({ error: 'No file' }, { status: 400 })
    const result = await uploadImage(user.id, file)
    if ('error' in result) return NextResponse.json({ error: result.error, code: result.error }, { status: result.error === 'failed' ? 500 : result.error === 'limit' || result.error === 'storage' ? 429 : 400 })
    return NextResponse.json(result)
  } catch (err) {
    console.error('[support] upload route error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
