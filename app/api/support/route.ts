import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { SUPPORT_MAX_CHARS, SUPPORT_PER_DAY, addMessage, loadMessages, markRead, sentLastDay } from '@/lib/server/support'
import { parseBody } from '@/lib/server/validation'

const Body = z.object({ body: z.string().trim().min(1).max(SUPPORT_MAX_CHARS) })

/** The learner's conversation with support (opening it marks the replies as read) */
export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const messages = await loadMessages(user.id)
    if (messages.length) await markRead(user.id, 'user')
    return NextResponse.json({ messages })
  } catch (err) {
    console.error('[support] get error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}

/** The learner writes to support */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const parsed = await parseBody(request, Body)
    if (parsed.error) return parsed.error
    if ((await sentLastDay(user.id)) >= SUPPORT_PER_DAY) {
      return NextResponse.json({ error: 'Too many messages today', code: 'limit_reached' }, { status: 429 })
    }
    const message = await addMessage(user.id, 'user', parsed.data.body)
    return NextResponse.json({ message })
  } catch (err) {
    console.error('[support] post error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
