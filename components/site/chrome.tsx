import Link from 'next/link'
import { Container, ButtonLink, Logo } from '@/components/site/ui'
import { MobileMenu } from '@/components/site/mobile-menu'
import { ThemeToggle } from '@/components/site/theme-toggle'
import { signupHref, sitePath, type ContentLang } from '@/lib/site/config'
import type { PageContent } from '@/lib/site/pages'

function navLinks(lang: ContentLang, c: PageContent) {
  return [
    { href: `${sitePath(lang)}#how`, label: c['nav.method'] },
    { href: sitePath(lang, 'pricing'), label: c['nav.pricing'] },
    { href: sitePath(lang, 'level-test'), label: c['nav.test'] },
    { href: sitePath(lang, 'blog'), label: c['nav.blog'] },
    { href: sitePath(lang, 'about'), label: c['nav.about'] },
    { href: sitePath(lang, 'contact'), label: c['nav.contact'] },
  ]
}

export function SiteHeader({ lang, c }: { lang: ContentLang; c: PageContent }) {
  const links = navLinks(lang, c)
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <Container className="relative flex h-16 items-center justify-between gap-6">
        <Link href={sitePath(lang)} aria-label="Become Bilingva" className="rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-0.5 lg:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-full px-3.5 py-2 text-[15px] text-foreground/75 transition-colors hover:bg-accent hover:text-foreground">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          <ButtonLink href="/login" variant="ghost">{c['header.login']}</ButtonLink>
          <ButtonLink href={signupHref('header')}>{c['header.cta']}</ButtonLink>
        </div>
        <MobileMenu
          links={links}
          login={{ href: '/login', label: c['header.login'] }}
          cta={{ href: signupHref('header'), label: c['header.cta'] }}
          openLabel={c['nav.menu']}
          closeLabel={c['nav.close']}
        />
      </Container>
    </header>
  )
}

export function SiteFooter({ lang, c }: { lang: ContentLang; c: PageContent }) {
  // Links grouped in columns, each with its heading
  const columns: { title: string; links: { href: string; label: string }[] }[] = [
    {
      title: c['footer.product'],
      links: [
        { href: `${sitePath(lang)}#how`, label: c['nav.method'] },
        { href: sitePath(lang, 'pricing'), label: c['nav.pricing'] },
        { href: sitePath(lang, 'level-test'), label: c['nav.test'] },
      ],
    },
    {
      title: c['footer.company'],
      links: [
        { href: sitePath(lang, 'about'), label: c['nav.about'] },
        { href: sitePath(lang, 'blog'), label: c['nav.blog'] },
        { href: sitePath(lang, 'contact'), label: c['nav.contact'] },
      ],
    },
    {
      title: c['footer.account'],
      links: [
        { href: '/login', label: c['header.login'] },
        { href: signupHref('footer'), label: c['header.cta'] },
      ],
    },
  ]

  return (
    <footer className="border-t border-border bg-card">
      <Container className="py-14">
        <div className="grid gap-12 md:grid-cols-[1.6fr_repeat(3,1fr)] md:gap-8">
          <div className="max-w-xs space-y-4">
            <Logo size="lg" />
            <p className="text-[15px] leading-relaxed text-muted-foreground">{c['footer.tagline']}</p>
          </div>
          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 md:contents">
            {columns.map((col) => (
              <nav key={col.title} aria-label={col.title} className="space-y-4">
                <h2 className="text-sm font-semibold uppercase tracking-[0.1em] text-foreground">{col.title}</h2>
                <ul className="space-y-3">
                  {col.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className="text-[15px] text-muted-foreground transition-colors hover:text-foreground">{l.label}</Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-border/70 pt-6 text-sm text-muted-foreground">
          <span>© {new Date().getFullYear()} Become Bilingva. {c['footer.rights']}</span>
          <ThemeToggle label={c['footer.theme']} light={c['footer.light']} dark={c['footer.dark']} />
        </div>
      </Container>
    </footer>
  )
}

/** The closing call to action, at the bottom of the pages */
export function SiteCta({ c, place }: { c: PageContent; place: string }) {
  return (
    <section className="py-16 sm:py-24">
      <Container>
        <div className="relative overflow-hidden rounded-[2rem] bg-primary px-6 py-14 text-center text-primary-foreground sm:px-12 sm:py-16">
          <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 -left-16 h-72 w-72 rounded-full bg-white/10" />
          <div className="relative mx-auto max-w-2xl space-y-5">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{c['cta.title']}</h2>
            <p className="text-lg leading-relaxed opacity-90">{c['cta.text']}</p>
            <Link
              href={signupHref(place)}
              className="inline-flex h-13 items-center justify-center rounded-full bg-primary-foreground px-8 text-base font-semibold text-primary transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-foreground"
            >
              {c['cta.button']}
            </Link>
          </div>
        </div>
      </Container>
    </section>
  )
}
