import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin } from '@/lib/server/admin-guard'
import { parseBody } from '@/lib/server/validation'
import { POST_ADMIN_FIELDS, PostSchema, dbErrorResponse, rebuildSite } from '@/lib/server/site-admin'
import type { ContentLang } from '@/lib/site/config'

type Ctx = { params: Promise<{ id: string }> }
const Id = z.string().uuid()

async function read(id: string) {
  return createAdminClient().from('site_posts').select(POST_ADMIN_FIELDS).eq('id', id).maybeSingle()
}

export async function GET(_request: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin()
  if (guard.error) return guard.error
  const id = Id.safeParse((await params).id)
  if (!id.success) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const { data, error } = await read(id.data)
  if (error) return dbErrorResponse(error, 'post read')
  return data ? NextResponse.json({ post: data }) : NextResponse.json({ error: 'Not found' }, { status: 404 })
}

/** Saves the post; publishing for the first time stamps the date */
export async function PATCH(request: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin()
  if (guard.error) return guard.error
  const id = Id.safeParse((await params).id)
  if (!id.success) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const parsed = await parseBody(request, PostSchema)
  if (parsed.error) return parsed.error
  const post = parsed.data

  const before = await read(id.data)
  if (before.error) return dbErrorResponse(before.error, 'post read')
  if (!before.data) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const { error } = await createAdminClient().from('site_posts').update({
    ...post,
    published_at: post.status === 'published' ? post.published_at ?? before.data.published_at ?? new Date().toISOString() : post.published_at ?? before.data.published_at,
    updated_at: new Date().toISOString(),
  }).eq('id', id.data)
  if (error) return dbErrorResponse(error, 'post save')
  // The old language too, in case the post moved
  rebuildSite(post.lang, before.data.lang as ContentLang)
  return NextResponse.json({ ok: true })
}

export async function DELETE(_request: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin()
  if (guard.error) return guard.error
  const id = Id.safeParse((await params).id)
  if (!id.success) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const { data, error } = await createAdminClient().from('site_posts').delete().eq('id', id.data).select('lang').maybeSingle()
  if (error) return dbErrorResponse(error, 'post delete')
  if (data) rebuildSite(data.lang as ContentLang)
  return NextResponse.json({ ok: true })
}
