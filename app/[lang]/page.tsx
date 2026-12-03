import Link from 'next/link'
import {
  ArrowRight, BookOpen, CalendarCheck, Check, ChevronDown, Gauge, Languages, PenLine, Repeat, RefreshCw, ShieldCheck, Sparkles,
} from 'lucide-react'
import { Container, ButtonLink, Eyebrow } from '@/components/site/ui'
import { SiteCta } from '@/components/site/chrome'
import { PostCard } from '@/components/site/post-card'
import { getPageContent, listPosts } from '@/lib/server/site'
import { siteMetadata } from '@/lib/site/meta'
import { siteLang } from '@/lib/site/params'
import { signupHref, sitePath } from '@/lib/site/config'
import type { PageContent } from '@/lib/site/pages'
import type { Metadata } from 'next'

type Props = { params: Promise<{ lang: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = await siteLang(params)
  const c = await getPageContent('home', lang)
  return siteMetadata({ lang, title: c['seo.title'], description: c['seo.description'] })
}

/** Numbered fields that exist on the page: steps.1, steps.2, … */
function numbered(c: PageContent, prefix: string, suffix = 'title'): number[] {
  const out: number[] = []
  for (let i = 1; c[`${prefix}.${i}.${suffix}`] !== undefined; i++) out.push(i)
  return out
}

const STEP_ICONS = [BookOpen, Repeat, PenLine]
const FEATURE_ICONS = [Sparkles, ShieldCheck, Gauge, CalendarCheck, RefreshCw, Languages]

export default async function HomePage({ params }: Props) {
  const lang = await siteLang(params)
  const [c, common, posts] = await Promise.all([getPageContent('home', lang), getPageContent('common', lang), listPosts(lang, 3)])

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute -top-40 left-1/2 h-[36rem] w-[60rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
        <Container className="relative grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <div className="space-y-7">
            <Eyebrow>{c['hero.eyebrow']}</Eyebrow>
            <h1 className="text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">{c['hero.title']}</h1>
            <p className="max-w-xl text-lg leading-relaxed text-muted-foreground sm:text-xl">{c['hero.subtitle']}</p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href={signupHref('hero')} size="lg">
                {c['hero.button']} <ArrowRight className="h-5 w-5" />
              </ButtonLink>
              <ButtonLink href="#how" size="lg" variant="outline">{c['hero.secondary']}</ButtonLink>
            </div>
            <p className="text-sm text-muted-foreground">{c['hero.note']}</p>
          </div>
          <RoundTripMock c={c} />
        </Container>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-20 py-16 sm:py-24">
        <Container className="space-y-12">
          <div className="mx-auto max-w-2xl space-y-4 text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{c['steps.title']}</h2>
            <p className="text-lg leading-relaxed text-muted-foreground">{c['steps.subtitle']}</p>
          </div>
          <ol className="grid gap-5 md:grid-cols-3">
            {numbered(c, 'steps').map((i) => {
              const Icon = STEP_ICONS[i - 1] ?? Sparkles
              return (
                <li key={i} className="relative rounded-3xl border border-border bg-card p-7">
                  <div className="mb-6 flex items-center justify-between">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/12 text-primary"><Icon className="h-6 w-6" /></span>
                    <span className="text-5xl font-bold text-primary/15" aria-hidden="true">{i}</span>
                  </div>
                  <h3 className="mb-2 text-xl font-semibold">{c[`steps.${i}.title`]}</h3>
                  <p className="leading-relaxed text-muted-foreground">{c[`steps.${i}.text`]}</p>
                </li>
              )
            })}
          </ol>
        </Container>
      </section>

      {/* The method */}
      <section className="py-16 sm:py-24">
        <Container>
          <div className="grid gap-12 rounded-[2rem] border border-border bg-card p-7 sm:p-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
            <div className="space-y-5">
              <Eyebrow>{c['method.eyebrow']}</Eyebrow>
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{c['method.title']}</h2>
              <p className="text-lg leading-relaxed text-muted-foreground">{c['method.text']}</p>
              <Link href={sitePath(lang, 'blog')} className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
                {c['method.link']} <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              {numbered(c, 'method').map((i) => (
                <div key={i} className="space-y-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{i}</span>
                  <h3 className="text-lg font-semibold">{c[`method.${i}.title`]}</h3>
                  <p className="leading-relaxed text-muted-foreground">{c[`method.${i}.text`]}</p>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </section>

      {/* Features */}
      <section className="py-16 sm:py-24">
        <Container className="space-y-12">
          <h2 className="text-center text-3xl font-bold tracking-tight sm:text-4xl">{c['features.title']}</h2>
          <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {numbered(c, 'features').map((i) => {
              const Icon = FEATURE_ICONS[i - 1] ?? Sparkles
              return (
                <div key={i} className="flex gap-4">
                  <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary"><Icon className="h-5 w-5" /></span>
                  <div className="space-y-1.5">
                    <h3 className="text-lg font-semibold">{c[`features.${i}.title`]}</h3>
                    <p className="leading-relaxed text-muted-foreground">{c[`features.${i}.text`]}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </Container>
      </section>

      {/* From the blog */}
      {posts.length > 0 && (
        <section className="py-16 sm:py-24">
          <Container className="space-y-10">
            <div className="flex items-end justify-between gap-4">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{c['blogTeaser.title']}</h2>
              <Link href={sitePath(lang, 'blog')} className="inline-flex flex-shrink-0 items-center gap-1 font-semibold text-primary hover:underline">
                {c['blogTeaser.button']} <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid gap-5 md:grid-cols-3">
              {posts.map((p) => <PostCard key={p.id} post={p} lang={lang} />)}
            </div>
          </Container>
        </section>
      )}

      {/* FAQ */}
      <section className="py-16 sm:py-24">
        <Container className="max-w-3xl space-y-10">
          <h2 className="text-center text-3xl font-bold tracking-tight sm:text-4xl">{c['faq.title']}</h2>
          <div className="divide-y divide-border rounded-3xl border border-border bg-card">
            {numbered(c, 'faq', 'q').map((i) => (
              <details key={i} className="group px-6 py-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold">
                  {c[`faq.${i}.q`]}
                  <ChevronDown className="h-5 w-5 flex-shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <p className="pt-3 leading-relaxed text-muted-foreground">{c[`faq.${i}.a`]}</p>
              </details>
            ))}
          </div>
        </Container>
      </section>

      <SiteCta c={common} place="home-bottom" />
    </>
  )
}

/** A picture of the round-trip exercise, drawn with the page's own texts */
function RoundTripMock({ c }: { c: PageContent }) {
  return (
    <div className="relative mx-auto w-full max-w-md" aria-hidden="true">
      <div className="absolute -inset-4 -z-10 rotate-3 rounded-[2.5rem] bg-primary/10" />
      <div className="space-y-4 rounded-[2rem] border border-border bg-card p-6 shadow-xl shadow-primary/5 sm:p-7">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/12 text-primary"><Repeat className="h-[18px] w-[18px]" /></span>
          <span className="text-sm font-semibold">{c['mock.label']}</span>
        </div>
        <div className="rounded-2xl bg-muted px-4 py-3.5">
          <p className="mb-1 text-xs font-medium text-muted-foreground">{c['mock.yoursLabel']}</p>
          <p className="text-[15px] leading-relaxed">{c['mock.yours']}</p>
        </div>
        <div className="rounded-2xl border-2 border-primary/40 px-4 py-3.5">
          <p className="mb-1 text-xs font-medium text-muted-foreground">{c['mock.attemptLabel']}</p>
          <p className="text-[17px] font-medium leading-relaxed">{c['mock.attempt']}</p>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-green-600/10 px-3.5 py-2.5 text-sm font-semibold text-green-700 dark:text-green-400">
          <Check className="h-4 w-4" /> {c['mock.verdict']}
        </div>
        <p className="rounded-xl bg-primary/[0.07] px-3.5 py-3 text-sm leading-relaxed text-foreground/85">💡 {c['mock.tip']}</p>
      </div>
    </div>
  )
}
