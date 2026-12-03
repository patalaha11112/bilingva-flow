import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin } from '@/lib/server/admin-guard'
import type { SupportThreadSummary } from '@/types/support'

/** Inbox: every conversation, unread first, then the newest */
export async function GET() {
  try {
    const guard = await requireAdmin()
    if (guard.error) return guard.error
    const db = createAdminClient()

    const { data: threads, error } = await db.from('support_threads')
      .select('user_id, status, tag, last_message_at, unread_admin')
      .order('last_message_at', { ascending: false })
      .limit(500)
    if (error) throw error
    const ids = (threads ?? []).map((t) => t.user_id as string)

    const [{ data: auth }, { data: latest }] = await Promise.all([
      db.auth.admin.listUsers({ perPage: 1000 }),
      ids.length
        ? db.from('support_messages').select('user_id, author, body, created_at').in('user_id', ids)
            .order('created_at', { ascending: false }).limit(2000)
        : Promise.resolve({ data: [] as { user_id: string; author: 'user' | 'admin'; body: string; created_at: string }[] }),
    ])
    const email = new Map((auth?.users ?? []).map((u) => [u.id, u.email ?? '']))
    const last = new Map<string, { author: 'user' | 'admin'; body: string }>()
    for (const m of latest ?? []) if (!last.has(m.user_id)) last.set(m.user_id, m)

    const inbox: SupportThreadSummary[] = (threads ?? []).map((t) => ({
      user_id: t.user_id,
      email: email.get(t.user_id) ?? '',
      status: t.status,
      tag: t.tag,
      last_message_at: t.last_message_at,
      unread_admin: t.unread_admin,
      preview: (last.get(t.user_id)?.body ?? '').slice(0, 140),
      preview_author: last.get(t.user_id)?.author ?? 'user',
    }))
    inbox.sort((a, b) => Number(b.unread_admin) - Number(a.unread_admin))
    return NextResponse.json({ threads: inbox })
  } catch (err) {
    console.error('[admin/support] list error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
