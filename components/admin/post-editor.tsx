'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ExternalLink, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useT } from '@/hooks/use-t'
import { Button } from '@/components/ui/button'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { AdminTitle } from '@/components/admin/shell'
import { AutoTextarea, Card, Field, LangTabs, inputClass, useLeaveGuard } from '@/components/admin/form'
import { Markdown } from '@/lib/site/markdown'
import { SITE_LANGS, SLUG_RE, SOURCE_LANG, sitePath, slugify, type ContentLang } from '@/lib/site/config'
import type { PostStatus, SitePost } from '@/types/site'

type Draft = Pick<SitePost, 'lang' | 'slug' | 'title' | 'excerpt' | 'body' | 'seo_title' | 'seo_description' | 'status' | 'published_at'>

const EMPTY: Draft = { lang: SOURCE_LANG, slug: '', title: '', excerpt: '', body: '', seo_title: '', seo_description: '', status: 'draft', published_at: null }

const toDateInput = (iso: string | null) => (iso ? iso.slice(0, 10) : '')
// Noon UTC keeps the chosen day in every time zone
const fromDateInput = (v: string) => (v ? `${v}T12:00:00.000Z` : null)

/** Write or edit a blog post: language (like a category), address, text with a preview, search texts, publishing */
export function PostEditor({ post }: { post?: SitePost }) {
  const { t } = useT()
  const router = useRouter()
  const ui = t.admin.site
  const p = ui.posts
  const [d, setD] = useState<Draft>(post ?? EMPTY)
  const [saved, setSaved] = useState<Draft>(post ?? EMPTY)
  // A new post's address follows its title until it is edited by hand
  const [slugTouched, setSlugTouched] = useState(!!post)
  const [tab, setTab] = useState<'write' | 'preview'>('write')
  const [state, setState] = useState<{ kind: 'idle' | 'saving' | 'saved' | 'failed'; error?: string }>({ kind: 'idle' })

  const dirty = JSON.stringify(d) !== JSON.stringify(saved)
  useLeaveGuard(dirty)

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((cur) => ({ ...cur, [k]: v, ...(k === 'title' && !slugTouched ? { slug: slugify(String(v)) } : {}) }))
    setState({ kind: 'idle' })
  }

  const save = async (status: PostStatus = d.status) => {
    const next = { ...d, status }
    if (!next.title.trim() || !SLUG_RE.test(next.slug)) return setState({ kind: 'failed', error: p.errors.invalid })
    setState({ kind: 'saving' })
    try {
      const res = await fetch(post ? `/api/admin/site/posts/${post.id}` : '/api/admin/site/posts', {
        method: post ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      })
      const body = (await res.json().catch(() => null)) as { id?: string; error?: string } | null
      if (!res.ok) {
        const code = body?.error
        return setState({ kind: 'failed', error: code === 'slug_taken' ? p.errors.slug_taken : code === 'migration' ? ui.migration : res.status === 400 ? p.errors.invalid : p.errors.generic })
      }
      const stamped = { ...next, published_at: next.published_at ?? (status === 'published' ? new Date().toISOString() : null) }
      setD(stamped)
      setSaved(stamped)
      setState({ kind: 'saved' })
      if (!post && body?.id) router.replace(`/admin/posts/${body.id}`)
    } catch {
      setState({ kind: 'failed', error: p.errors.generic })
    }
  }

  const remove = async () => {
    if (!post) return
    const res = await fetch(`/api/admin/site/posts/${post.id}`, { method: 'DELETE' }).catch(() => null)
    if (res?.ok) {
      setSaved(d) // nothing to guard any more
      router.push('/admin/posts')
    } else setState({ kind: 'failed', error: p.errors.generic })
  }

  const live = SITE_LANGS.includes(d.lang)
  const url = sitePath(d.lang, 'blog', d.slug || '…')
  const words = d.body.split(/\s+/).filter(Boolean).length
  const published = saved.status === 'published'

  return (
    <div className="pb-24">
      <Link href="/admin/posts" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" /> {p.back}
      </Link>
      <AdminTitle
        action={post && published && live && (
          <Button variant="outline" asChild>
            <a href={sitePath(saved.lang, 'blog', saved.slug)} target="_blank" rel="noreferrer"><ExternalLink className="mr-1 h-4 w-4" />{ui.openOnSite}</a>
          </Button>
        )}
      >
        <span className="flex items-center gap-3">
          {post ? saved.title || p.new : p.new}
          {post && (
            <span className={cn('rounded-full px-2.5 py-0.5 text-sm font-medium',
              published ? 'bg-green-600/12 text-green-700 dark:text-green-400' : 'bg-muted text-muted-foreground')}>
              {p.status[saved.status]}
            </span>
          )}
        </span>
      </AdminTitle>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-4">
          <Card>
            <Field label={p.postTitle} htmlFor="post-title">
              <input id="post-title" value={d.title} onChange={(e) => set('title', e.target.value)} maxLength={160}
                className={cn(inputClass, 'h-12 text-lg font-semibold')} />
            </Field>
            <Field label={p.slug} htmlFor="post-slug" hint={p.slugHint(url)}>
              <input id="post-slug" value={d.slug} maxLength={80} spellCheck={false}
                onChange={(e) => { setSlugTouched(true); set('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-')) }}
                onBlur={() => set('slug', slugify(d.slug))}
                className={cn(inputClass, 'h-10 font-mono text-sm')} />
            </Field>
            <Field label={p.excerpt} htmlFor="post-excerpt" hint={p.excerptHint}>
              <AutoTextarea id="post-excerpt" value={d.excerpt} onChange={(v) => set('excerpt', v)} maxLength={400} />
            </Field>
          </Card>

          <Card>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[17px] font-semibold">{p.body}</h2>
              <div className="flex rounded-full border border-border p-0.5 text-sm" role="tablist">
                {(['write', 'preview'] as const).map((k) => (
                  <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                    className={cn('rounded-full px-3 py-1', tab === k ? 'bg-primary/10 font-semibold text-primary' : 'text-muted-foreground')}>
                    {p[k]}
                  </button>
                ))}
              </div>
            </div>
            {tab === 'write' ? (
              <>
                <AutoTextarea value={d.body} onChange={(v) => set('body', v)} minRows={18} maxLength={60000}
                  aria-label={p.body} className="font-mono text-[14px]" />
                <p className="text-xs text-muted-foreground">{p.markdownHelp} · {p.words(words)}</p>
              </>
            ) : (
              <div className="min-h-64 rounded-xl border border-border bg-background px-5 py-6 sm:px-8">
                <h1 className="mb-4 text-3xl font-bold tracking-tight">{d.title}</h1>
                {d.excerpt && <p className="mb-6 text-lg text-muted-foreground">{d.excerpt}</p>}
                <Markdown source={d.body} />
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card title={p.lang}>
            <LangTabs value={d.lang} onChange={(l: ContentLang) => set('lang', l)} names={ui.langNames} liveLabel={ui.live} />
            <p className="text-xs text-muted-foreground">{live ? p.langHint : p.notLiveLang}</p>
          </Card>

          <Card title={p.seo}>
            <Field label={p.seoTitle} htmlFor="post-seo-title">
              <input id="post-seo-title" value={d.seo_title} onChange={(e) => set('seo_title', e.target.value)} maxLength={160}
                placeholder={d.title} className={cn(inputClass, 'h-10 text-sm')} />
            </Field>
            <Field label={p.seoDescription} htmlFor="post-seo-desc" hint={p.seoHint}>
              <AutoTextarea id="post-seo-desc" value={d.seo_description} onChange={(v) => set('seo_description', v)} maxLength={300}
                placeholder={d.excerpt} className="text-sm" />
            </Field>
            <Field label={p.publishedAt} htmlFor="post-date">
              <input id="post-date" type="date" value={toDateInput(d.published_at)} onChange={(e) => set('published_at', fromDateInput(e.target.value))}
                className={cn(inputClass, 'h-10 text-sm')} />
            </Field>
          </Card>

          {post && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" className="w-full text-destructive hover:text-destructive"><Trash2 className="mr-1 h-4 w-4" />{p.delete}</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{p.deleteTitle}</AlertDialogTitle>
                  <AlertDialogDescription>{p.deleteText}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{p.cancel}</AlertDialogCancel>
                  <AlertDialogAction onClick={remove} className="bg-destructive text-white hover:bg-destructive/90">{p.delete}</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 backdrop-blur lg:left-60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-end gap-2 px-4 py-3 lg:px-8">
          <p className={cn('min-w-0 flex-1 text-sm', state.kind === 'failed' ? 'text-destructive' : 'text-muted-foreground')} role="status">
            {state.kind === 'failed' ? state.error : state.kind === 'saved' ? (post ? ui.saved : p.created) : dirty ? ui.unsaved : ''}
          </p>
          {published ? (
            <>
              <Button variant="outline" className="h-11" disabled={state.kind === 'saving'} onClick={() => save('draft')}>{p.unpublish}</Button>
              <Button className="h-11 px-6" disabled={state.kind === 'saving' || !dirty} onClick={() => save('published')}>{state.kind === 'saving' ? ui.saving : p.save}</Button>
            </>
          ) : (
            <>
              <Button variant="outline" className="h-11" disabled={state.kind === 'saving' || (!dirty && !!post)} onClick={() => save('draft')}>{p.saveDraft}</Button>
              <Button className="h-11 px-6" disabled={state.kind === 'saving'} onClick={() => save('published')}>{state.kind === 'saving' ? ui.saving : p.publish}</Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
