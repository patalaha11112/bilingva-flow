import { cache } from 'react'
import { createClient } from '@supabase/supabase-js'
import { mergeContent, type PageContent } from '@/lib/site/pages'
import { SOURCE_LANG, type ContentLang, type PageKey } from '@/lib/site/config'
import type { SitePost } from '@/types/site'

// ============================================
// What the public site reads. Pages are built ahead of time and rebuilt when
// an admin saves (revalidatePath), so visitors never wait for the database.
// Before the migration runs (or if the database is down) the site still
// works: the built-in English texts, no posts.
// ============================================

/**
 * A failed read. Tables not created yet → use the built-in texts. Any other
 * failure while the site is being refreshed → throw, so Next keeps serving the
 * last good version instead of caching the fallback. During the build itself
 * the fallback is used, so a sleeping database never blocks a deploy.
 */
function fallback<T>(where: string, err: unknown, value: T): T {
  const e = err as { code?: string; message?: string } | null
  const missingTable = e?.code === 'PGRST205' || e?.code === '42P01'
  const building = process.env.NEXT_PHASE === 'phase-production-build'
  console.error(`[site] ${where}:`, e?.message ?? err)
  if (missingTable || building) return value
  throw new Error(`[site] ${where}: ${e?.message ?? 'read failed'}`)
}

/** Cache tag of everything the site reads: an admin's save clears it (revalidateTag) */
export const SITE_CACHE_TAG = 'site-content'

/**
 * Database reads for the site. Next keeps their answers in its data cache
 * with the page (an hour, or until an admin saves); the tag lets a save clear
 * them, and the header gives them their own cache entries.
 */
function siteDb() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: {
      headers: { 'x-site-cache': '1' },
      fetch: (input, init) => fetch(input, { ...init, next: { revalidate: 3600, tags: [SITE_CACHE_TAG] } }),
    },
  })
}

export const POST_FIELDS = 'id, lang, slug, title, excerpt, body, seo_title, seo_description, status, published_at, translation_of, updated_at'

/** A page's texts in a language, field by field falling back to English */
export const getPageContent = cache(async (page: PageKey, lang: ContentLang): Promise<PageContent> => {
  const saved: Partial<Record<ContentLang, PageContent>> = {}
  try {
    const { data, error } = await siteDb()
      .from('site_pages')
      .select('lang, content')
      .eq('page', page)
      .in('lang', [...new Set([lang, SOURCE_LANG])])
    if (error) throw error
    for (const row of data ?? []) saved[row.lang as ContentLang] = (row.content ?? {}) as PageContent
  } catch (err) {
    return fallback('page texts', err, mergeContent(page, {}, lang))
  }
  return mergeContent(page, saved, lang)
})

/** Published posts in a language, newest first */
export const listPosts = cache(async (lang: ContentLang, limit = 50): Promise<SitePost[]> => {
  try {
    const { data, error } = await siteDb()
      .from('site_posts')
      .select(POST_FIELDS)
      .eq('lang', lang)
      .eq('status', 'published')
      .lte('published_at', new Date().toISOString())
      .order('published_at', { ascending: false })
      .limit(limit)
    if (error) throw error
    return (data ?? []) as SitePost[]
  } catch (err) {
    return fallback('posts', err, [])
  }
})

/** One published post, or null */
export const getPost = cache(async (lang: ContentLang, slug: string): Promise<SitePost | null> => {
  try {
    const { data, error } = await siteDb()
      .from('site_posts')
      .select(POST_FIELDS)
      .eq('lang', lang)
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle()
    if (error) throw error
    return data as SitePost | null
  } catch (err) {
    return fallback('post', err, null)
  }
})
