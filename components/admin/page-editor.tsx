'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, ExternalLink, RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useT } from '@/hooks/use-t'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminTitle } from '@/components/admin/shell'
import { AutoTextarea, Card, Field, LangTabs, inputClass, useLeaveGuard } from '@/components/admin/form'
import { SITE_PAGES, type PageContent, type SiteField } from '@/lib/site/pages'
import { PAGE_PATHS, SITE_LANGS, SOURCE_LANG, sitePath, type ContentLang, type PageKey } from '@/lib/site/config'

type Saved = Partial<Record<ContentLang, PageContent>>

/**
 * The texts of one site page, section by section, in the chosen language.
 * English fields start with the built-in text; other languages start empty
 * and show the English text as a hint (an empty field falls back to it).
 */
export function PageEditor({ page }: { page: PageKey }) {
  const { t } = useT()
  const ui = t.admin.site
  const [saved, setSaved] = useState<Saved | null | 'error' | 'migration'>(null)
  const [lang, setLang] = useState<ContentLang>(SOURCE_LANG)
  // Edits not saved yet, per language
  const [drafts, setDrafts] = useState<Saved>({})
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle')

  useEffect(() => {
    fetch(`/api/admin/site/pages/${page}`)
      .then(async (res) => {
        if (res.ok) return setSaved(((await res.json()) as { content: Saved }).content)
        const body = (await res.json().catch(() => null)) as { error?: string } | null
        setSaved(body?.error === 'migration' ? 'migration' : 'error')
      })
      .catch(() => setSaved('error'))
  }, [page])

  const loaded = saved && saved !== 'error' && saved !== 'migration' ? saved : {}
  const isSource = lang === SOURCE_LANG
  /** What English shows for a field: the saved text, or the built-in one */
  const english = (f: SiteField) => loaded[SOURCE_LANG]?.[f.key] || f.value
  const value = (f: SiteField) => drafts[lang]?.[f.key] ?? (loaded[lang]?.[f.key] ?? (isSource ? f.value : ''))
  const dirty = Object.keys(drafts[lang] ?? {}).length > 0
  useLeaveGuard(Object.values(drafts).some((d) => d && Object.keys(d).length > 0))

  const setField = (key: string, v: string) => {
    setDrafts((cur) => ({ ...cur, [lang]: { ...cur[lang], [key]: v } }))
    setState('idle')
  }

  const save = async () => {
    setState('saving')
    const content: PageContent = {}
    for (const s of SITE_PAGES[page]) for (const f of s.fields) content[f.key] = value(f)
    try {
      const res = await fetch(`/api/admin/site/pages/${page}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang, content }),
      })
      if (!res.ok) throw new Error(String(res.status))
      const kept = Object.fromEntries(Object.entries(content).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v))
      setSaved((cur) => ({ ...(cur && typeof cur === 'object' ? cur : {}), [lang]: kept }))
      setDrafts((cur) => ({ ...cur, [lang]: {} }))
      setState('saved')
    } catch {
      setState('failed')
    }
  }

  const path = PAGE_PATHS[page]
  const live = SITE_LANGS.includes(lang)

  return (
    <div className="pb-24">
      <Link href="/admin/pages" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" /> {ui.allPages}
      </Link>
      <AdminTitle
        action={path && live && (
          <Button variant="outline" asChild>
            <a href={sitePath(lang, ...path)} target="_blank" rel="noreferrer"><ExternalLink className="mr-1 h-4 w-4" />{ui.openOnSite}</a>
          </Button>
        )}
      >
        {ui.pageNames[page]}
      </AdminTitle>

      {saved === 'migration' && <p className="mb-4 rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">{ui.migration}</p>}
      {saved === 'error' && <p className="py-16 text-center text-sm text-muted-foreground">{t.admin.loadError}</p>}
      {saved === null && <Skeleton className="h-96 rounded-2xl" />}

      {saved !== null && saved !== 'error' && (
        <div className="mx-auto max-w-3xl space-y-4">
          <div className="space-y-2">
            <LangTabs value={lang} onChange={setLang} names={ui.langNames} liveLabel={ui.live} />
            {!live && <p className="text-xs text-muted-foreground">{ui.notLive}</p>}
            {!isSource && <p className="text-xs text-muted-foreground">{ui.emptyFallback}</p>}
          </div>

          {SITE_PAGES[page].map((section) => (
            <Card key={section.id} title={ui.sections[section.id]}>
              {section.fields.map((f) => {
                const id = `f-${f.key}`
                const v = value(f)
                const label = f.n ? ui.item(ui.kinds[f.kind], f.n) : ui.kinds[f.kind]
                const changed = isSource ? v !== f.value : v !== ''
                const hint = f.kind === 'email' ? ui.emailHint : f.kind === 'list' ? ui.listHint : f.long ? ui.paragraphs : undefined
                return (
                  <Field
                    key={f.key}
                    htmlFor={id}
                    label={label}
                    hint={hint}
                    action={changed && (
                      <button type="button" onClick={() => setField(f.key, isSource ? f.value : '')} title={ui.reset} aria-label={ui.reset}
                        className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground">
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  >
                    {f.long ? (
                      <AutoTextarea id={id} value={v} onChange={(x) => setField(f.key, x)} maxLength={5000} placeholder={isSource ? undefined : english(f)} />
                    ) : (
                      <input id={id} value={v} onChange={(e) => setField(f.key, e.target.value)} maxLength={500}
                        type={f.kind === 'email' ? 'email' : 'text'}
                        placeholder={isSource ? undefined : english(f)} className={cn(inputClass, 'h-11')} />
                    )}
                  </Field>
                )
              })}
            </Card>
          ))}
        </div>
      )}

      {saved !== null && saved !== 'error' && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 backdrop-blur lg:left-60">
          <div className="mx-auto flex max-w-3xl items-center justify-end gap-3 px-4 py-3">
            <p className={cn('flex-1 text-sm', state === 'failed' ? 'text-destructive' : 'text-muted-foreground')} role="status">
              {state === 'failed' ? ui.saveError : state === 'saved' ? ui.saved : dirty ? ui.unsaved : ''}
            </p>
            <Button onClick={save} disabled={state === 'saving' || saved === 'migration' || (!dirty && state !== 'failed')} className="h-11 px-6">
              {state === 'saving' ? ui.saving : ui.save}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
