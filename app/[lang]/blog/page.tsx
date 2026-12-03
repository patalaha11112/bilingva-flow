import { Container } from '@/components/site/ui'
import { SiteCta } from '@/components/site/chrome'
import { PostCard } from '@/components/site/post-card'
import { getPageContent, listPosts } from '@/lib/server/site'
import { siteMetadata } from '@/lib/site/meta'
import { siteLang } from '@/lib/site/params'
import type { Metadata } from 'next'

type Props = { params: Promise<{ lang: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = await siteLang(params)
  const c = await getPageContent('blog', lang)
  return siteMetadata({ lang, path: ['blog'], title: c['seo.title'], description: c['seo.description'] })
}

export default async function BlogPage({ params }: Props) {
  const lang = await siteLang(params)
  const [c, common, posts] = await Promise.all([getPageContent('blog', lang), getPageContent('common', lang), listPosts(lang)])

  return (
    <>
      <Container className="space-y-12 py-16 sm:py-20">
        <header className="max-w-2xl space-y-4">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{c['hero.title']}</h1>
          <p className="text-lg leading-relaxed text-muted-foreground sm:text-xl">{c['hero.subtitle']}</p>
        </header>
        {posts.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-border px-6 py-16 text-center text-muted-foreground">{c['list.empty']}</p>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((p) => <PostCard key={p.id} post={p} lang={lang} minutesLabel={c['list.minutes']} />)}
          </div>
        )}
      </Container>
      <SiteCta c={common} place="blog" />
    </>
  )
}
