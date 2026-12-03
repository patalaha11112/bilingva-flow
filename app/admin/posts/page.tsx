'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useT } from '@/hooks/use-t'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminTitle, useAdminDate } from '@/components/admin/shell'
import { CONTENT_LANGS, type ContentLang } from '@/lib/site/config'
import type { SitePostRow } from '@/types/site'

/** Blog posts in every language, filtered by language like categories */
export default function PostsPage() {
  const { t } = useT()
  const date = useAdminDate()
  const ui = t.admin.site
  const [posts, setPosts] = useState<SitePostRow[] | null | 'error' | 'migration'>(null)
  const [lang, setLang] = useState<ContentLang | 'all'>('all')

  useEffect(() => {
    fetch('/api/admin/site/posts')
      .then(async (res) => {
        if (res.ok) return setPosts(((await res.json()) as { posts: SitePostRow[] }).posts)
        const body = (await res.json().catch(() => null)) as { error?: string } | null
        setPosts(body?.error === 'migration' ? 'migration' : 'error')
      })
      .catch(() => setPosts('error'))
  }, [])

  const list = Array.isArray(posts) ? posts.filter((p) => lang === 'all' || p.lang === lang) : []
  const count = (l: ContentLang) => (Array.isArray(posts) ? posts.filter((p) => p.lang === l).length : 0)

  return (
    <>
      <AdminTitle action={<Button asChild><Link href="/admin/posts/new"><Plus className="mr-1 h-4 w-4" />{ui.posts.new}</Link></Button>}>
        {ui.posts.title}
      </AdminTitle>
      {posts === 'migration' && <p className="mb-4 rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">{ui.migration}</p>}
      {posts === 'error' && <p className="py-16 text-center text-sm text-muted-foreground">{t.admin.loadError}</p>}
      {posts === null && <Skeleton className="h-48 rounded-2xl" />}
      {Array.isArray(posts) && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {(['all', ...CONTENT_LANGS] as const).map((l) => (
              <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l}
                className={cn('rounded-full border px-3.5 py-1.5 text-sm transition-colors',
                  lang === l ? 'border-primary bg-primary/10 font-semibold text-primary' : 'border-border text-foreground/80 hover:bg-accent')}>
                {l === 'all' ? `${ui.posts.all} · ${posts.length}` : `${ui.langNames[l]} · ${count(l)}`}
              </button>
            ))}
          </div>
          {list.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">{ui.posts.empty}</p>
          ) : (
            <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
              {list.map((p) => (
                <Link key={p.id} href={`/admin/posts/${p.id}`} className="flex items-center gap-3 px-5 py-4 transition-colors hover:bg-accent/40">
                  <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-semibold uppercase text-muted-foreground">{p.lang}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{p.title}</p>
                    <p className="truncate text-xs text-muted-foreground">/{p.lang}/blog/{p.slug}</p>
                  </div>
                  <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium',
                    p.status === 'published' ? 'bg-green-600/12 text-green-700 dark:text-green-400' : 'bg-muted text-muted-foreground')}>
                    {ui.posts.status[p.status]}
                  </span>
                  <span className="hidden w-20 text-right text-xs text-muted-foreground sm:block">{date(p.published_at ?? p.updated_at)}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  )
}
