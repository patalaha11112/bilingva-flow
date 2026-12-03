import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin } from '@/lib/server/admin-guard'
import { parseBody } from '@/lib/server/validation'
import { dbErrorResponse, pageContentSchema, rebuildSite } from '@/lib/server/site-admin'
import { isPageKey } from '@/lib/site/config'

type Ctx = { params: Promise<{ page: string }> }

/** The saved texts of a page in every language: { content: { en: {...}, ru: {...} } } */
export async function GET(_request: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin()
  if (guard.error) return guard.error
  const { page } = await params
  if (!isPageKey(page)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const { data, error } = await createAdminClient().from('site_pages').select('lang, content, updated_at').eq('page', page)
  if (error) return dbErrorResponse(error, 'page read')
  return NextResponse.json({
    content: Object.fromEntries((data ?? []).map((r) => [r.lang, r.content])),
    updated: Object.fromEntries((data ?? []).map((r) => [r.lang, r.updated_at])),
  })
}

/** Saves a page's texts in one language and rebuilds the site in that language */
export async function PUT(request: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin()
  if (guard.error) return guard.error
  const { page } = await params
  if (!isPageKey(page)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const parsed = await parseBody(request, pageContentSchema(page))
  if (parsed.error) return parsed.error
  const { lang, content } = parsed.data
  const { error } = await createAdminClient().from('site_pages').upsert({
    page, lang, content, updated_by: guard.adminId, updated_at: new Date().toISOString(),
  })
  if (error) return dbErrorResponse(error, 'page save')
  rebuildSite(lang)
  return NextResponse.json({ ok: true })
}
