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
import { groupArticles, isOutdated, type VersionRow } from '@/lib/site/translations'

/** Blog articles: one row each, with the languages it is written in */
export default function PostsPage() {
  const { t } = useT()
  const date = useAdminDate()
  const ui = t.admin.site
  const p = ui.posts
  const [rows, setRows] = useState<VersionRow[] | null | 'error' | 'migration'>(null)
  const [lang, setLang] = useState<ContentLang | 'all'>('all')

  useEffect(() => {
    fetch('/api/admin/site/posts')
      .then(async (res) => {
        if (res.ok) return setRows(((await res.json()) as { posts: VersionRow[] }).posts)
        const body = (await res.json().catch(() => null)) as { error?: string } | null
        setRows(body?.error === 'migration' ? 'migration' : 'error')
      })
      .catch(() => setRows('error'))
  }, [])

  const groups = Array.isArray(rows) ? groupArticles(rows) : []
  const shown = groups.filter((g) => lang === 'all' || g.versions[lang])
  const count = (l: ContentLang) => groups.filter((g) => g.versions[l]).length

  return (
    <>
      <AdminTitle action={<Button asChild><Link href="/admin/posts/new"><Plus className="mr-1 h-4 w-4" />{p.new}</Link></Button>}>
        {p.title}
      </AdminTitle>
      {rows === 'migration' && <p className="mb-4 rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">{ui.migration}</p>}
      {rows === 'error' && <p className="py-16 text-center text-sm text-muted-foreground">{t.admin.loadError}</p>}
      {rows === null && <Skeleton className="h-48 rounded-2xl" />}
      {Array.isArray(rows) && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {(['all', ...CONTENT_LANGS] as const).map((l) => (
              <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l}
                className={cn('rounded-full border px-3.5 py-1.5 text-sm transition-colors',
                  lang === l ? 'border-primary bg-primary/10 font-semibold text-primary' : 'border-border text-foreground/80 hover:bg-accent')}>
                {l === 'all' ? `${p.all} · ${groups.length}` : `${ui.langNames[l]} · ${count(l)}`}
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">{p.empty}</p>
          ) : (
            <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
              {shown.map((g) => {
                // The title in the chosen language, else the original's
                const main = (lang !== 'all' && g.versions[lang]) || g.original
                const langs = Object.keys(g.versions).length
                return (
                  <div key={g.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                    <Link href={`/admin/posts/${main.id}`} className="min-w-0 flex-1 hover:text-primary">
                      <p className="truncate font-medium">{main.title}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {p.langsCount(langs)} · {date(main.published_at ?? main.updated_at)}
                      </p>
                    </Link>
                    <div className="flex flex-wrap gap-1.5">
                      {CONTENT_LANGS.map((l) => {
                        const v = g.versions[l]
                        if (!v) {
                          return (
                            <Link key={l} href={`/admin/posts/new?from=${g.id}&lang=${l}`} title={p.addTranslation(ui.langNames[l])}
                              className="flex h-7 items-center gap-0.5 rounded-full border border-dashed border-border px-2.5 text-xs font-semibold uppercase text-muted-foreground hover:border-primary hover:text-primary">
                              <Plus className="h-3 w-3" />{l}
                            </Link>
                          )
                        }
                        const stale = isOutdated(g.original, v)
                        return (
                          <Link key={l} href={`/admin/posts/${v.id}`}
                            title={`${ui.langNames[l]}: ${p.versionStatus[v.status]}${stale ? ` · ${p.outdated}` : ''}`}
                            className={cn('relative flex h-7 items-center rounded-full px-2.5 text-xs font-semibold uppercase',
                              v.status === 'published' ? 'bg-green-600/12 text-green-700 dark:text-green-400' : 'bg-muted text-muted-foreground')}>
                            {l}
                            {stale && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-amber-500" aria-hidden="true" />}
                          </Link>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-green-600" />{p.versionStatus.published}</span>
            <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-muted-foreground/40" />{p.versionStatus.draft}</span>
            <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-500" />{p.outdated}</span>
            <span>+ {p.addTranslation('…').replace(/:.*$/, '')}</span>
          </p>
        </div>
      )}
    </>
  )
}
