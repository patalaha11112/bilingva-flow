import type { MetadataRoute } from 'next'
import { SITE_INDEXABLE, SITE_URL } from '@/lib/site/config'

// The app and its API are not worth crawling; the site is indexed only after launch (SITE_INDEXING=on)
export default function robots(): MetadataRoute.Robots {
  const rules = { userAgent: '*', allow: '/', disallow: ['/admin', '/api/', '/settings', '/support'] }
  // Before launch the pages stay crawlable on purpose: crawlers must read their
  // noindex (app/layout.tsx) to keep them out of search; a robots.txt block
  // would hide the noindex and a linked page could still be listed
  if (!SITE_INDEXABLE) return { rules }
  return { rules, sitemap: `${SITE_URL}/sitemap.xml` }
}
