// ============================================
// The public website (the app's advertising site): its languages, pages and
// addresses. Pages live under /<lang>/…; only the languages in SITE_LANGS are
// open to visitors, the others can already be written in the admin panel.
// ============================================

/** Languages a page or post can be written in (chosen like a category in the admin panel) */
export const CONTENT_LANGS = ['en', 'ru', 'es', 'de'] as const
export type ContentLang = (typeof CONTENT_LANGS)[number]

/** Languages the site is open in. Pilot: English only */
export const SITE_LANGS: readonly ContentLang[] = ['en']

/** The language every page falls back to, field by field */
export const SOURCE_LANG: ContentLang = 'en'

export const PAGE_KEYS = ['common', 'home', 'pricing', 'test', 'about', 'contact', 'blog'] as const
export type PageKey = (typeof PAGE_KEYS)[number]

/** Where each page lives on the site (common: the header and footer of every page) */
export const PAGE_PATHS: Record<PageKey, string[] | null> = {
  common: null, home: [], pricing: ['pricing'], test: ['level-test'], about: ['about'], contact: ['contact'], blog: ['blog'],
}

/** Search engines are kept out until launch: set SITE_INDEXING=on in Vercel
 *  (and redeploy) to open the site for indexing */
export const SITE_INDEXABLE = process.env.SITE_INDEXING === 'on'

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://bilingva-flow.vercel.app').replace(/\/$/, '')

export const isContentLang = (v: unknown): v is ContentLang => CONTENT_LANGS.includes(v as ContentLang)
export const isSiteLang = (v: unknown): v is ContentLang => SITE_LANGS.includes(v as ContentLang)
export const isPageKey = (v: unknown): v is PageKey => PAGE_KEYS.includes(v as PageKey)

/** Whether a path belongs to the public site (no sign-in, no app chrome) */
export function isSitePath(pathname: string): boolean {
  const first = pathname.split('/')[1] ?? ''
  return isContentLang(first)
}

/** The address of a page on the site: sitePath('en', 'about') → /en/about */
export function sitePath(lang: ContentLang, ...rest: string[]): string {
  return '/' + [lang, ...rest].filter(Boolean).join('/')
}

/** Sign-up link from the site, marked so the admin panel shows where people came from */
export function signupHref(place: string): string {
  return `/register?utm_source=site&utm_medium=website&utm_campaign=${encodeURIComponent(place)}`
}

/** URL slug from a title: "Why Round Trip Works!" → why-round-trip-works */
export function slugify(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '')
}

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
