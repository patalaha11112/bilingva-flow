import { Mail, MessageCircle } from 'lucide-react'
import { Container, ButtonLink, Paras } from '@/components/site/ui'
import { getPageContent } from '@/lib/server/site'
import { siteMetadata } from '@/lib/site/meta'
import { siteLang } from '@/lib/site/params'
import type { Metadata } from 'next'

type Props = { params: Promise<{ lang: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = await siteLang(params)
  const c = await getPageContent('contact', lang)
  return siteMetadata({ lang, path: ['contact'], title: c['seo.title'], description: c['seo.description'] })
}

export default async function ContactPage({ params }: Props) {
  const lang = await siteLang(params)
  const c = await getPageContent('contact', lang)
  const email = c['email.address'].trim()

  return (
    <Container className="max-w-4xl space-y-12 py-16 sm:py-24">
      <header className="max-w-2xl space-y-4">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{c['hero.title']}</h1>
        <p className="text-lg leading-relaxed text-muted-foreground sm:text-xl">{c['hero.subtitle']}</p>
      </header>

      <div className={email ? 'grid gap-5 md:grid-cols-2' : 'max-w-xl'}>
        <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-8">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/12 text-primary"><MessageCircle className="h-6 w-6" /></span>
          <h2 className="text-2xl font-semibold">{c['chat.title']}</h2>
          <Paras text={c['chat.text']} className="flex-1 leading-relaxed text-muted-foreground" />
          <ButtonLink href="/support" className="self-start">{c['chat.button']}</ButtonLink>
        </section>

        {/* Shown once an address is filled in the admin panel */}
        {email && (
          <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-8">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/12 text-primary"><Mail className="h-6 w-6" /></span>
            <h2 className="text-2xl font-semibold">{c['email.title']}</h2>
            <Paras text={c['email.text']} className="flex-1 leading-relaxed text-muted-foreground" />
            <a href={`mailto:${email}`} className="self-start text-lg font-semibold text-primary hover:underline">{email}</a>
          </section>
        )}
      </div>
    </Container>
  )
}
