import type { Metadata } from 'next'
import { SITE_LANGS, SITE_URL, SOURCE_LANG, sitePath, type ContentLang } from '@/lib/site/config'

/** Title, description, canonical address, language versions and link previews of a site page */
export function siteMetadata({ lang, path = [], title, description, type = 'website', publishedAt }: {
  lang: ContentLang
  path?: string[]
  title: string
  description: string
  type?: 'website' | 'article'
  publishedAt?: string | null
}): Metadata {
  const url = sitePath(lang, ...path)
  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical: url,
      // Every open language version of the page (Google shows each visitor theirs)
      languages: {
        ...Object.fromEntries(SITE_LANGS.map((l) => [l, sitePath(l, ...path)])),
        'x-default': sitePath(SOURCE_LANG, ...path),
      },
    },
    openGraph: {
      type,
      url,
      title,
      description,
      siteName: 'Become Bilingva',
      locale: lang,
      ...(type === 'article' && publishedAt ? { publishedTime: publishedAt } : {}),
    },
    twitter: { card: 'summary_large_image', title, description },
  }
}

export const SITE_BASE = new URL(SITE_URL)
