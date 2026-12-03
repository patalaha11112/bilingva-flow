import type { MetadataRoute } from 'next'
import { listPosts } from '@/lib/server/site'
import { SITE_LANGS, SITE_URL, sitePath } from '@/lib/site/config'

// Every public page in every open language, for search engines
export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = []
  for (const lang of SITE_LANGS) {
    for (const [path, priority] of [[[], 1], [['pricing'], 0.8], [['level-test'], 0.9], [['about'], 0.6], [['contact'], 0.4], [['blog'], 0.8]] as [string[], number][]) {
      entries.push({ url: SITE_URL + sitePath(lang, ...path), changeFrequency: 'weekly', priority })
    }
    for (const post of await listPosts(lang, 1000)) {
      entries.push({ url: SITE_URL + sitePath(lang, 'blog', post.slug), lastModified: post.updated_at, changeFrequency: 'monthly', priority: 0.7 })
    }
  }
  return entries
}
