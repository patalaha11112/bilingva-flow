import { revalidatePath, revalidateTag } from 'next/cache'
import { SITE_CACHE_TAG } from '@/lib/server/site'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { CONTENT_LANGS, SLUG_RE, isSiteLang, sitePath, type ContentLang, type PageKey } from '@/lib/site/config'
import { pageKeys } from '@/lib/site/pages'

// ============================================
// Editing the site from the admin panel: what may be saved, and rebuilding
// the affected pages right after a save.
// ============================================

const Lang = z.enum(CONTENT_LANGS)

/** Texts of one page in one language. Only the page's own fields; empty ones are dropped (they fall back) */
export function pageContentSchema(page: PageKey) {
  const keys = new Set(pageKeys(page))
  return z.object({
    lang: Lang,
    content: z.record(z.string().max(5000))
      .refine((c) => Object.keys(c).every((k) => keys.has(k)), 'Unknown field')
      .transform((c) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v))),
  })
}

export const PostSchema = z.object({
  lang: Lang,
  slug: z.string().trim().max(80).regex(SLUG_RE),
  title: z.string().trim().min(1).max(160),
  excerpt: z.string().trim().max(400).default(''),
  body: z.string().max(60000).default(''),
  seo_title: z.string().trim().max(160).default(''),
  seo_description: z.string().trim().max(300).default(''),
  status: z.enum(['draft', 'published']).default('draft'),
  published_at: z.string().datetime({ offset: true }).nullable().optional(),
  translation_of: z.string().uuid().nullable().optional(),
})
export type PostInput = z.infer<typeof PostSchema>

export const POST_ADMIN_FIELDS = 'id, lang, slug, title, excerpt, body, seo_title, seo_description, status, published_at, translation_of, updated_at'
export const POST_LIST_FIELDS = 'id, lang, slug, title, status, published_at, updated_at, translation_of'

/** Rebuilds every page of a language on the site (texts are shared through the header, footer and lists) */
export function rebuildSite(...langs: ContentLang[]) {
  revalidateTag(SITE_CACHE_TAG, { expire: 0 })
  for (const lang of new Set(langs)) {
    if (isSiteLang(lang)) revalidatePath(sitePath(lang), 'layout')
  }
  revalidatePath('/sitemap.xml')
}

type DbError = { code?: string; message?: string } | null

/** The answer for a database error: tables missing (migration not run), a taken slug, or a failure */
export function dbErrorResponse(error: DbError, where: string) {
  if (error?.code === 'PGRST205' || error?.code === '42P01') return NextResponse.json({ error: 'migration' }, { status: 503 })
  if (error?.code === '23505') return NextResponse.json({ error: 'slug_taken' }, { status: 409 })
  console.error(`[admin/site] ${where}:`, error?.message)
  return NextResponse.json({ error: 'generic' }, { status: 500 })
}
