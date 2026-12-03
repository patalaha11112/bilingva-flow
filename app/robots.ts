import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site/config'

// The site is open to search engines; the app and its API are not worth crawling
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api/', '/settings', '/support'] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
