import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin } from '@/lib/server/admin-guard'
import { dbErrorResponse } from '@/lib/server/site-admin'

/** Which pages have saved texts in which language, and when they were changed */
export async function GET() {
  const guard = await requireAdmin()
  if (guard.error) return guard.error
  const { data, error } = await createAdminClient().from('site_pages').select('page, lang, updated_at')
  if (error) return dbErrorResponse(error, 'pages list')
  return NextResponse.json({ saved: data ?? [] })
}
