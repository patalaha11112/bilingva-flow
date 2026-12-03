import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdmin } from '@/lib/server/admin-guard'
import { uploadImage } from '@/lib/server/support'

/** A screenshot for an admin's reply in this learner's conversation */
export async function POST(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const guard = await requireAdmin()
    if (guard.error) return guard.error
    const userId = z.string().uuid().parse((await params).userId)
    const file = (await request.formData()).get('file')
    if (!(file instanceof File)) return NextResponse.json({ error: 'No file' }, { status: 400 })
    const result = await uploadImage(userId, file, true)
    if ('error' in result) return NextResponse.json({ error: result.error, code: result.error }, { status: result.error === 'failed' ? 500 : result.error === 'limit' || result.error === 'storage' ? 429 : 400 })
    return NextResponse.json(result)
  } catch (err) {
    console.error('[admin/support] upload error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
