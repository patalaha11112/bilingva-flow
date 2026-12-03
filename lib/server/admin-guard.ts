import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { isAppAdmin } from '@/lib/server/access'

/**
 * For admin API routes: the signed-in admin's id, or the error response to
 * return. Must run before any data is read with the service role.
 */
export async function requireAdmin(): Promise<{ adminId: string; error?: never } | { adminId?: never; error: NextResponse }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  if (!(await isAppAdmin(user.id))) return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  return { adminId: user.id }
}
