import Link from 'next/link'
import { sitePath, type ContentLang } from '@/lib/site/config'
import { readingMinutes } from '@/lib/site/markdown'
import type { SitePost } from '@/types/site'

export function postDate(lang: ContentLang, iso: string | null): string {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

export function PostCard({ post, lang, minutesLabel }: { post: SitePost; lang: ContentLang; minutesLabel?: string }) {
  const minutes = readingMinutes(post.body)
  return (
    <Link
      href={sitePath(lang, 'blog', post.slug)}
      className="group flex flex-col rounded-3xl border border-border bg-card p-7 transition-shadow hover:shadow-lg hover:shadow-primary/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <p className="mb-3 text-sm text-muted-foreground">
        <time dateTime={post.published_at ?? undefined}>{postDate(lang, post.published_at)}</time>
        {minutesLabel && <> · {minutesLabel.replace('{n}', String(minutes))}</>}
      </p>
      <h3 className="mb-2 text-xl font-semibold leading-snug group-hover:text-primary">{post.title}</h3>
      {post.excerpt && <p className="leading-relaxed text-muted-foreground">{post.excerpt}</p>}
    </Link>
  )
}
