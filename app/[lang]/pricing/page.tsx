import { Check, HeartHandshake } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Container, ButtonLink, Eyebrow, Paras } from '@/components/site/ui'
import { getPageContent } from '@/lib/server/site'
import { siteMetadata } from '@/lib/site/meta'
import { siteLang } from '@/lib/site/params'
import { signupHref, sitePath } from '@/lib/site/config'
import type { Metadata } from 'next'

type Props = { params: Promise<{ lang: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = await siteLang(params)
  const c = await getPageContent('pricing', lang)
  return siteMetadata({ lang, path: ['pricing'], title: c['seo.title'], description: c['seo.description'] })
}

const PLANS = ['free', 'standard', 'pro'] as const
/** The plan shown as the most popular */
const FEATURED = 'standard'

export default async function PricingPage({ params }: Props) {
  const lang = await siteLang(params)
  const c = await getPageContent('pricing', lang)

  return (
    <>
      <Container className="max-w-3xl space-y-4 pb-12 pt-16 text-center sm:pt-24">
        <Eyebrow>{c['hero.eyebrow']}</Eyebrow>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{c['hero.title']}</h1>
        <p className="text-lg leading-relaxed text-muted-foreground sm:text-xl">{c['hero.subtitle']}</p>
      </Container>

      <Container>
        <div className="grid items-stretch gap-5 lg:grid-cols-3">
          {PLANS.map((plan) => {
            const featured = plan === FEATURED
            const features = c[`${plan}.features`].split('\n').map((x) => x.trim()).filter(Boolean)
            return (
              <section
                key={plan}
                aria-labelledby={`plan-${plan}`}
                className={cn(
                  'relative flex flex-col rounded-[2rem] border bg-card p-8',
                  featured ? 'border-primary shadow-xl shadow-primary/10 lg:-my-3 lg:py-11' : 'border-border'
                )}
              >
                {featured && (
                  <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-primary px-3.5 py-1 text-sm font-semibold text-primary-foreground">
                    {c['plans.popular']}
                  </span>
                )}
                <h2 id={`plan-${plan}`} className="text-xl font-semibold">{c[`${plan}.name`]}</h2>
                <p className="mt-4 flex items-baseline gap-1.5">
                  <span className="text-5xl font-bold tracking-tight">{c[`${plan}.price`]}</span>
                  <span className="text-muted-foreground">{c['plans.period']}</span>
                </p>
                <p className="mt-3 leading-relaxed text-muted-foreground">{c[`${plan}.text`]}</p>
                <ul className="my-7 flex-1 space-y-3">
                  {features.map((feature, i) => (
                    <li key={i} className="flex gap-3">
                      <Check className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" strokeWidth={2.6} />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <ButtonLink href={signupHref(`pricing-${plan}`)} size="lg" variant={featured ? 'primary' : 'outline'} className="w-full">
                  {c[`${plan}.button`]}
                </ButtonLink>
              </section>
            )
          })}
        </div>
        <p className="mx-auto mt-10 max-w-2xl text-center text-sm leading-relaxed text-muted-foreground">{c['plans.note']}</p>
      </Container>

      <section className="py-16 sm:py-24">
        <Container className="max-w-4xl">
          <div className="flex flex-col gap-6 rounded-[2rem] border border-border bg-card p-8 sm:flex-row sm:items-center sm:p-10">
            <span className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl bg-primary/12 text-primary">
              <HeartHandshake className="h-7 w-7" />
            </span>
            <div className="flex-1 space-y-2">
              <h2 className="text-2xl font-bold tracking-tight">{c['refugee.title']}</h2>
              <Paras text={c['refugee.text']} className="leading-relaxed text-muted-foreground" />
            </div>
            <ButtonLink href={sitePath(lang, 'contact')} variant="outline" size="lg" className="flex-shrink-0">{c['refugee.button']}</ButtonLink>
          </div>
        </Container>
      </section>
    </>
  )
}
