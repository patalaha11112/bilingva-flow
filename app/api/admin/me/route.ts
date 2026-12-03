import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin } from '@/lib/server/admin-guard'

/** Admin panel shell: is this user an admin, and how many support conversations wait for an answer */
export async function GET() {
  const guard = await requireAdmin()
  if (guard.error) return guard.error
  const { count } = await createAdminClient().from('support_threads')
    .select('user_id', { count: 'exact', head: true }).eq('unread_admin', true)
  return NextResponse.json({ supportUnread: count ?? 0 })
}
