import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin } from '@/lib/server/admin-guard'
import { SUPPORT_MAX_CHARS, addMessage, loadMessages, markRead, ownAttachments } from '@/lib/server/support'
import { parseBody } from '@/lib/server/validation'
import { SUPPORT_TAGS } from '@/types/support'

type Ctx = { params: Promise<{ userId: string }> }
const UserId = z.string().uuid()

/** One conversation; opening it marks the learner's messages as read */
export async function GET(_request: NextRequest, { params }: Ctx) {
  try {
    const guard = await requireAdmin()
    if (guard.error) return guard.error
    const userId = UserId.parse((await params).userId)
    const db = createAdminClient()
    const [messages, { data: thread }, { data: profile }] = await Promise.all([
      loadMessages(userId),
      db.from('support_threads').select('status, tag').eq('user_id', userId).maybeSingle(),
      db.from('user_profiles').select('last_seen_at').eq('id', userId).maybeSingle(),
    ])
    if (thread) await markRead(userId, 'admin')
    return NextResponse.json({
      messages, status: thread?.status ?? 'open', tag: thread?.tag ?? null,
      // For "last online …" when the learner isn't in the app now
      lastSeenAt: (profile as { last_seen_at?: string | null } | null)?.last_seen_at ?? null,
    })
  } catch (err) {
    console.error('[admin/support] get error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}

const Reply = z.object({
  body: z.string().trim().max(SUPPORT_MAX_CHARS).default(''),
  attachments: z.array(z.string().max(200)).max(3).optional(),
})

/** An admin answers (the learner sees it in the app) */
export async function POST(request: NextRequest, { params }: Ctx) {
  try {
    const guard = await requireAdmin()
    if (guard.error) return guard.error
    const userId = UserId.parse((await params).userId)
    const parsed = await parseBody(request, Reply)
    if (parsed.error) return parsed.error
    const attachments = ownAttachments(userId, parsed.data.attachments)
    if (!parsed.data.body && attachments.length === 0) return NextResponse.json({ error: 'Empty message' }, { status: 400 })
    await addMessage(userId, 'admin', parsed.data.body, attachments, guard.adminId)
    return NextResponse.json({ messages: await loadMessages(userId) })
  } catch (err) {
    console.error('[admin/support] reply error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}

const Patch = z.object({
  status: z.enum(['open', 'closed']).optional(),
  tag: z.enum(SUPPORT_TAGS as [string, ...string[]]).nullable().optional(),
})

/** Status (open/closed) and topic tag */
export async function PATCH(request: NextRequest, { params }: Ctx) {
  try {
    const guard = await requireAdmin()
    if (guard.error) return guard.error
    const userId = UserId.parse((await params).userId)
    const parsed = await parseBody(request, Patch)
    if (parsed.error) return parsed.error
    const { error } = await createAdminClient().from('support_threads').update(parsed.data).eq('user_id', userId)
    if (error) throw error
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[admin/support] patch error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
