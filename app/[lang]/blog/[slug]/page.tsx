import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { Container, ButtonLink } from '@/components/site/ui'
import { postDate } from '@/components/site/post-card'
import { getPageContent, getPost, listPosts } from '@/lib/server/site'
import { Markdown, readingMinutes } from '@/lib/site/markdown'
import { siteMetadata } from '@/lib/site/meta'
import { siteLang } from '@/lib/site/params'
import { SITE_URL, isSiteLang, signupHref, sitePath } from '@/lib/site/config'
import type { Metadata } from 'next'

type Props = { params: Promise<{ lang: string; slug: string }> }

// Published posts are built ahead of time; newer ones on their first visit
export const dynamicParams = true
export async function generateStaticParams({ params }: { params: { lang: string } }) {
  if (!isSiteLang(params.lang)) return []
  return (await listPosts(params.lang, 1000)).map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const lang = await siteLang(params)
  const post = await getPost(lang, slug)
  if (!post) return {}
  return siteMetadata({
    lang,
    path: ['blog', post.slug],
    title: post.seo_title || post.title,
    description: post.seo_description || post.excerpt,
    type: 'article',
    publishedAt: post.published_at,
  })
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params
  const lang = await siteLang(params)
  const [post, c] = await Promise.all([getPost(lang, slug), getPageContent('blog', lang)])
  if (!post) notFound()

  // Structured data: lets search engines show the article with its date
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.seo_description || post.excerpt,
    datePublished: post.published_at,
    dateModified: post.updated_at,
    inLanguage: lang,
    mainEntityOfPage: `${SITE_URL}${sitePath(lang, 'blog', post.slug)}`,
    publisher: { '@type': 'Organization', name: 'Become Bilingva' },
  }

  return (
    <article className="py-12 sm:py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <Container className="max-w-3xl">
        <Link href={sitePath(lang, 'blog')} className="mb-8 inline-flex items-center gap-1.5 text-[15px] text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> {c['list.back']}
        </Link>
        <header className="mb-10 space-y-5">
          <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">{post.title}</h1>
          {post.excerpt && <p className="text-xl leading-relaxed text-muted-foreground">{post.excerpt}</p>}
          <p className="text-sm text-muted-foreground">
            <time dateTime={post.published_at ?? undefined}>{postDate(lang, post.published_at)}</time>
            {' · '}{c['list.minutes'].replace('{n}', String(readingMinutes(post.body)))}
          </p>
        </header>
        <Markdown source={post.body} />

        <aside className="mt-14 space-y-4 rounded-3xl border border-border bg-card p-8 text-center">
          <h2 className="text-2xl font-bold tracking-tight">{c['postCta.title']}</h2>
          <p className="text-lg leading-relaxed text-muted-foreground">{c['postCta.text']}</p>
          <ButtonLink href={signupHref(`post-${post.slug}`)} size="lg">{c['postCta.button']}</ButtonLink>
        </aside>
      </Container>
    </article>
  )
}
