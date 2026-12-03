import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin } from '@/lib/server/admin-guard'

/**
 * Admin panel shell: is this user an admin, and how many learner messages
 * wait for an answer. ?who=<user id> also returns that user's email (for a
 * "new message from …" notice), and how many kinds of errors are still open.
 */
export async function GET(request: NextRequest) {
  const guard = await requireAdmin()
  if (guard.error) return guard.error
  const db = createAdminClient()
  const { data: threads } = await db.from('support_threads').select('user_id').eq('unread_admin', true)
  const ids = (threads ?? []).map((t) => t.user_id as string)
  let supportUnread = 0
  if (ids.length) {
    const { data: msgs } = await db.from('support_messages').select('user_id, author')
      .in('user_id', ids).order('created_at', { ascending: false }).limit(1000)
    const answered = new Set<string>()
    for (const m of msgs ?? []) {
      if (m.author === 'admin') answered.add(m.user_id)
      else if (!answered.has(m.user_id)) supportUnread++
    }
  }
  // Kinds of errors from the last week not marked as fixed (missing table: 0)
  const { data: openErrors } = await db.from('app_errors').select('fingerprint')
    .is('resolved_at', null).gte('created_at', new Date(Date.now() - 7 * 86_400_000).toISOString()).limit(2000)
  const errorsOpen = new Set((openErrors ?? []).map((e) => e.fingerprint)).size

  const who = z.string().uuid().safeParse(request.nextUrl.searchParams.get('who'))
  const email = who.success ? (await db.auth.admin.getUserById(who.data)).data.user?.email ?? null : null
  return NextResponse.json({ supportUnread, errorsOpen, email })
}
