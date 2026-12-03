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
  const { data, error } = await createAdminClient().from('site_posts').insert({
    ...post,
    published_at: post.status === 'published' ? post.published_at ?? new Date().toISOString() : post.published_at ?? null,
    created_by: guard.adminId,
  }).select('id').single()
  if (error) return dbErrorResponse(error, 'post create')
  if (post.status === 'published') rebuildSite(post.lang)
  return NextResponse.json({ id: data.id })
}
