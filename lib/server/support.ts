import { createAdminClient } from '@/lib/supabase/admin'
import type { SupportMessage } from '@/types/support'

// ============================================
// Support conversations: one thread per learner. Written with the service
// role; learners read their own thread through the API.
// ============================================

export const SUPPORT_MAX_CHARS = 4000
/** Messages a learner can send a day (spam guard) */
export const SUPPORT_PER_DAY = 20

export async function loadMessages(userId: string): Promise<SupportMessage[]> {
  const { data, error } = await createAdminClient()
    .from('support_messages')
    .select('id, author, body, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
    .limit(500)
  if (error) throw error
  return (data ?? []) as SupportMessage[]
}

/** Adds a message; a learner's message reopens the thread and is unread for admins, an admin's for the learner */
export async function addMessage(userId: string, author: 'user' | 'admin', body: string, adminId?: string) {
  const db = createAdminClient()
  const now = new Date().toISOString()
  const { error: threadError } = await db.from('support_threads').upsert({
    user_id: userId,
    last_message_at: now,
    ...(author === 'user' ? { unread_admin: true, status: 'open' } : { unread_user: true }),
  }, { onConflict: 'user_id' })
  if (threadError) throw threadError
  const { data, error } = await db.from('support_messages')
    .insert({ user_id: userId, author, admin_id: adminId ?? null, body })
    .select('id, author, body, created_at')
    .single()
  if (error) throw error
  return data as SupportMessage
}

export async function markRead(userId: string, side: 'user' | 'admin') {
  await createAdminClient().from('support_threads')
    .update(side === 'user' ? { unread_user: false } : { unread_admin: false })
    .eq('user_id', userId)
}

/** Messages this learner sent in the last 24 hours */
export async function sentLastDay(userId: string) {
  const { count } = await createAdminClient().from('support_messages')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId).eq('author', 'user')
    .gte('created_at', new Date(Date.now() - 86_400_000).toISOString())
  return count ?? 0
}
