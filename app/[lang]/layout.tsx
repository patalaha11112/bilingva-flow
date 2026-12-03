import { notFound } from 'next/navigation'
import { SiteFooter, SiteHeader } from '@/components/site/chrome'
import { getPageContent } from '@/lib/server/site'
import { SITE_LANGS, isSiteLang } from '@/lib/site/config'
import { SITE_BASE } from '@/lib/site/meta'
import type { Metadata } from 'next'

// The public website: /en, /en/about, /en/contact, /en/blog, /en/blog/<post>.
// Built ahead of time for the open languages; an admin's save rebuilds it.
// Other first segments get a 404 from isSiteLang below. (dynamicParams = false
// here would also block blog posts published after the build.)
export const revalidate = 3600

export function generateStaticParams() {
  return SITE_LANGS.map((lang) => ({ lang }))
}

export const metadata: Metadata = { metadataBase: SITE_BASE }

export default async function SiteLayout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params
  if (!isSiteLang(lang)) notFound()
  const c = await getPageContent('common', lang)

  return (
    <div lang={lang} className="flex min-h-screen flex-col bg-background text-foreground">
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:shadow">
        Skip to content
      </a>
      <SiteHeader lang={lang} c={c} />
      <main id="content" className="flex-1">{children}</main>
      <SiteFooter lang={lang} c={c} />
    </div>
  )
}
