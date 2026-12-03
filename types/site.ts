import type { ContentLang } from '@/lib/site/config'

export type PostStatus = 'draft' | 'published'

/** A blog post as the site shows it */
export type SitePost = {
  id: string
  lang: ContentLang
  slug: string
  title: string
  excerpt: string
  body: string
  seo_title: string
  seo_description: string
  status: PostStatus
  published_at: string | null
  translation_of: string | null
  updated_at: string
}

/** A row of the posts list in the admin panel */
export type SitePostRow = Pick<SitePost, 'id' | 'lang' | 'slug' | 'title' | 'status' | 'published_at' | 'updated_at' | 'translation_of'>
