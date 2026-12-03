import Link from 'next/link'
import { Container, ButtonLink, Logo } from '@/components/site/ui'
import { MobileMenu } from '@/components/site/mobile-menu'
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
        <Link href={sitePath(lang)} aria-label="Bilingva Flow" className="rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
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
  return (
    <footer className="border-t border-border bg-card">
      <Container className="grid gap-10 py-12 md:grid-cols-[1.4fr_1fr]">
        <div className="max-w-sm space-y-3">
          <Logo />
          <p className="text-[15px] leading-relaxed text-muted-foreground">{c['footer.tagline']}</p>
        </div>
        <nav className="grid grid-cols-2 gap-x-6 gap-y-3 text-[15px] sm:grid-cols-3">
          {navLinks(lang, c).map((l) => (
            <Link key={l.href} href={l.href} className="text-foreground/75 hover:text-foreground">{l.label}</Link>
          ))}
          <Link href="/login" className="text-foreground/75 hover:text-foreground">{c['header.login']}</Link>
        </nav>
      </Container>
      <Container className="border-t border-border/70 py-6 text-sm text-muted-foreground">
        © {new Date().getFullYear()} Bilingva Flow. {c['footer.rights']}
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
