'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronRight, ExternalLink } from 'lucide-react'
import { useT } from '@/hooks/use-t'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminTitle, useAdminDate } from '@/components/admin/shell'
import { PAGE_KEYS, PAGE_PATHS, SOURCE_LANG, sitePath, type ContentLang, type PageKey } from '@/lib/site/config'

/** The site's pages: which languages have their own texts, and a link to edit each */
export default function SitePagesPage() {
  const { t } = useT()
  const date = useAdminDate()
  const ui = t.admin.site
  const [saved, setSaved] = useState<{ page: PageKey; lang: ContentLang; updated_at: string }[] | null | 'error' | 'migration'>(null)

  useEffect(() => {
    fetch('/api/admin/site/pages')
      .then(async (res) => {
        if (res.ok) return setSaved(((await res.json()) as { saved: [] }).saved)
        const body = (await res.json().catch(() => null)) as { error?: string } | null
        setSaved(body?.error === 'migration' ? 'migration' : 'error')
      })
      .catch(() => setSaved('error'))
  }, [])

  return (
    <>
      <AdminTitle>{ui.pagesTitle}</AdminTitle>
      <p className="-mt-2 mb-5 text-sm text-muted-foreground">{ui.pagesIntro}</p>
      {saved === 'migration' && <p className="mb-4 rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">{ui.migration}</p>}
      {saved === 'error' && <p className="py-16 text-center text-sm text-muted-foreground">{t.admin.loadError}</p>}
      {saved === null && <Skeleton className="h-64 rounded-2xl" />}
      {saved !== null && saved !== 'error' && (
        <div className="grid gap-3 lg:grid-cols-2">
          {PAGE_KEYS.map((page) => {
            const rows = Array.isArray(saved) ? saved.filter((r) => r.page === page) : []
            const path = PAGE_PATHS[page]
            return (
              <div key={page} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-5">
                <Link href={`/admin/pages/${page}`} className="min-w-0 flex-1 space-y-1">
                  <p className="font-semibold">{ui.pageNames[page]}</p>
                  <p className="text-xs text-muted-foreground">
                    {path ? sitePath(SOURCE_LANG, ...path) : '/en/*'} · {ui.savedLangs}{' '}
                    {rows.length ? rows.map((r) => `${r.lang.toUpperCase()} (${date(r.updated_at)})`).join(', ') : ui.noSaved}
                  </p>
                </Link>
                {path && (
                  <a href={sitePath(SOURCE_LANG, ...path)} target="_blank" rel="noreferrer" aria-label={ui.openOnSite} title={ui.openOnSite}
                    className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground">
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
                <Link href={`/admin/pages/${page}`} aria-label={ui.pageNames[page]} className="rounded-lg p-2 text-muted-foreground hover:bg-accent">
                  <ChevronRight className="h-5 w-5" />
                </Link>
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}
