import { Container, Eyebrow, Paras } from '@/components/site/ui'
import { SiteCta } from '@/components/site/chrome'
import { getPageContent } from '@/lib/server/site'
import { siteMetadata } from '@/lib/site/meta'
import { siteLang } from '@/lib/site/params'
import type { Metadata } from 'next'

type Props = { params: Promise<{ lang: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = await siteLang(params)
  const c = await getPageContent('about', lang)
  return siteMetadata({ lang, path: ['about'], title: c['seo.title'], description: c['seo.description'] })
}

export default async function AboutPage({ params }: Props) {
  const lang = await siteLang(params)
  const [c, common] = await Promise.all([getPageContent('about', lang), getPageContent('common', lang)])
  const values = [1, 2, 3, 4, 5, 6].filter((i) => c[`values.${i}.title`] !== undefined)

  return (
    <>
      <Container className="max-w-3xl space-y-5 pb-8 pt-16 sm:pt-24">
        <Eyebrow>{c['hero.eyebrow']}</Eyebrow>
        <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">{c['hero.title']}</h1>
        <p className="text-xl leading-relaxed text-muted-foreground">{c['hero.subtitle']}</p>
      </Container>

      <Container className="max-w-3xl space-y-14 py-10 text-lg leading-relaxed text-foreground/85">
        {(['story', 'developer', 'app'] as const).map((id) => (
          <section key={id} className="space-y-4">
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{c[`${id}.title`]}</h2>
            <Paras text={c[`${id}.text`]} />
          </section>
        ))}
      </Container>

      <section className="py-12">
        <Container className="space-y-8">
          <h2 className="text-center text-3xl font-bold tracking-tight">{c['values.title']}</h2>
          <div className="grid gap-5 md:grid-cols-3">
            {values.map((i) => (
              <div key={i} className="space-y-2 rounded-3xl border border-border bg-card p-7">
                <h3 className="text-xl font-semibold">{c[`values.${i}.title`]}</h3>
                <p className="leading-relaxed text-muted-foreground">{c[`values.${i}.text`]}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <SiteCta c={common} place="about" />
    </>
  )
}
