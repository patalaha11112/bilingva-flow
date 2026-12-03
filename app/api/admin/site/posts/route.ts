import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin } from '@/lib/server/admin-guard'
import { parseBody } from '@/lib/server/validation'
import { POST_LIST_FIELDS, PostSchema, dbErrorResponse, rebuildSite } from '@/lib/server/site-admin'

/** All posts, newest first */
export async function GET() {
  const guard = await requireAdmin()
  if (guard.error) return guard.error
  const { data, error } = await createAdminClient().from('site_posts').select(POST_LIST_FIELDS).order('updated_at', { ascending: false })
  if (error) return dbErrorResponse(error, 'posts list')
  return NextResponse.json({ posts: data ?? [] })
}

export async function POST(request: NextRequest) {
  const guard = await requireAdmin()
  if (guard.error) return guard.error
  const parsed = await parseBody(request, PostSchema)
  if (parsed.error) return parsed.error
  const post = parsed.data
  const db = createAdminClient()
  // A translation: of an original (not of another translation), one per language
  if (post.translation_of) {
    const { data: original } = await db.from('site_posts').select('id, lang, translation_of').eq('id', post.translation_of).maybeSingle()
    if (!original || original.translation_of) return NextResponse.json({ error: 'invalid' }, { status: 400 })
    const { data: same } = await db.from('site_posts').select('id')
      .or(`id.eq.${original.id},translation_of.eq.${original.id}`).eq('lang', post.lang).limit(1)
    if (same?.length) return NextResponse.json({ error: 'translation_exists' }, { status: 409 })
  }
  const { data, error } = await db.from('site_posts').insert({
    ...post,
    published_at: post.status === 'published' ? post.published_at ?? new Date().toISOString() : post.published_at ?? null,
    created_by: guard.adminId,
  }).select('id').single()
  if (error) return dbErrorResponse(error, 'post create')
  if (post.status === 'published') rebuildSite(post.lang)
  return NextResponse.json({ id: data.id })
}
