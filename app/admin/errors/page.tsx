'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Check, ChevronDown, Copy, RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useT } from '@/hooks/use-t'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminTitle, useAdmin, useAdminDate } from '@/components/admin/shell'
import { shortUserAgent } from '@/lib/errors'
import type { ErrorGroup, ErrorOccurrence } from '@/types/errors'

const SOURCE_STYLE: Record<string, string> = {
  client: 'bg-sky-600/12 text-sky-700 dark:text-sky-400',
  server: 'bg-red-600/12 text-red-700 dark:text-red-400',
  ai: 'bg-violet-600/12 text-violet-700 dark:text-violet-400',
}

/** Everything needed to fix one kind of error, as text for the developer */
function groupReport(g: ErrorGroup, latest: ErrorOccurrence | null, kindLabel: string) {
  return [
    `Error: ${kindLabel} (${g.source}/${g.kind})`,
    `Message: ${g.message}`,
    `Seen: ${g.count} times, ${g.users} people, ${g.first} → ${g.last}`,
    `Status: ${g.open > 0 ? `${g.open} open` : 'fixed'}`,
    `Pages: ${g.paths.join(', ') || '—'}`,
    latest?.user_agent ? `Browser: ${latest.user_agent}` : '',
    latest?.context ? `Context: ${JSON.stringify(latest.context)}` : '',
    latest?.stack ? `Stack:\n${latest.stack}` : '',
    `Fingerprint: ${g.fingerprint}`,
  ].filter(Boolean).join('\n')
}

async function latestOccurrence(fp: string): Promise<ErrorOccurrence | null> {
  const res = await fetch(`/api/admin/errors/${fp}`).catch(() => null)
  if (!res?.ok) return null
  const { occurrences } = (await res.json()) as { occurrences: ErrorOccurrence[] }
  return occurrences[0] ?? null
}

/** Errors people ran into, grouped, with every occurrence and a "fixed" mark */
export default function ErrorsPage() {
  const { t } = useT()
  const ui = t.admin.errors
  const { refreshUnread } = useAdmin()
  const [status, setStatus] = useState<'open' | 'all'>('open')
  const [days, setDays] = useState(7)
  const [groups, setGroups] = useState<ErrorGroup[] | null | 'error' | 'migration'>(null)
  const [openFp, setOpenFp] = useState<string | null>(null)
  const [copyingAll, setCopyingAll] = useState(false)
  const [copiedAll, setCopiedAll] = useState(0)

  /** Every error the filter shows, with the details of its latest occurrence */
  const copyAll = async () => {
    if (!Array.isArray(groups) || groups.length === 0) return
    setCopyingAll(true)
    const shown = groups.slice(0, 40)
    const latest = await Promise.all(shown.map((g) => latestOccurrence(g.fingerprint)))
    const header = `Become Bilingva errors — filter: ${status === 'open' ? 'open only' : 'all'}, last ${days} day(s); ${groups.length} kinds` +
      (groups.length > shown.length ? ` (first ${shown.length} copied)` : '')
    const text = [header, ...shown.map((g, i) => `#${i + 1}\n${groupReport(g, latest[i], ui.kinds[g.kind] ?? g.kind)}`)].join('\n\n---\n\n')
    await navigator.clipboard?.writeText(text).catch(() => {})
    setCopyingAll(false)
    setCopiedAll(shown.length)
    setTimeout(() => setCopiedAll(0), 3000)
  }

  const load = useCallback(() => {
    fetch(`/api/admin/errors?days=${days}&status=${status}`)
      .then(async (res) => {
        if (res.ok) return setGroups(((await res.json()) as { groups: ErrorGroup[] }).groups)
        const body = (await res.json().catch(() => null)) as { error?: string } | null
        setGroups(body?.error === 'migration' ? 'migration' : 'error')
      })
      .catch(() => setGroups('error'))
  }, [days, status])

  useEffect(() => { load() }, [load])

  const chip = (on: boolean) => cn('rounded-full border px-3.5 py-1.5 text-sm transition-colors',
    on ? 'border-primary bg-primary/10 font-semibold text-primary' : 'border-border text-foreground/80 hover:bg-accent')

  return (
    <>
      <AdminTitle>{ui.title}</AdminTitle>
      <p className="-mt-2 mb-5 text-sm text-muted-foreground">{ui.intro}</p>

      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        {(['open', 'all'] as const).map((s) => (
          <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)} className={chip(status === s)}>{ui[s]}</button>
        ))}
        <span className="mx-1.5 h-5 w-px bg-border" aria-hidden="true" />
        {[1, 7, 30].map((d) => (
          <button key={d} type="button" aria-pressed={days === d} onClick={() => setDays(d)} className={chip(days === d)}>{ui.days[d]}</button>
        ))}
        <Button variant="outline" size="sm" className="ml-auto" onClick={copyAll} disabled={copyingAll || !Array.isArray(groups) || groups.length === 0}>
          {copiedAll ? <><Check className="mr-1 h-4 w-4 text-green-600" />{ui.copiedAll(copiedAll)}</> : <><Copy className="mr-1 h-4 w-4" />{ui.copyAll}</>}
        </Button>
      </div>

      {groups === 'migration' && <p className="rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">{ui.migration}</p>}
      {groups === 'error' && <p className="py-16 text-center text-sm text-muted-foreground">{t.admin.loadError}</p>}
      {groups === null && <Skeleton className="h-64 rounded-2xl" />}
      {Array.isArray(groups) && groups.length === 0 && (
        <p className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">{ui.empty}</p>
      )}
      {Array.isArray(groups) && groups.length > 0 && (
        <div className="space-y-2.5">
          {groups.map((g) => (
            <ErrorCard
              key={g.fingerprint}
              group={g}
              expanded={openFp === g.fingerprint}
              onToggle={() => setOpenFp(openFp === g.fingerprint ? null : g.fingerprint)}
              onChanged={() => { load(); refreshUnread() }}
            />
          ))}
        </div>
      )}
    </>
  )
}

function useAgo() {
  const { t } = useT()
  const ago = t.admin.errors.ago
  return (iso: string) => {
    const min = Math.round((Date.now() - Date.parse(iso)) / 60_000)
    if (min < 1) return ago.now
    if (min < 60) return ago.min(min)
    if (min < 60 * 24) return ago.hour(Math.round(min / 60))
    return ago.day(Math.round(min / 1440))
  }
}

function ErrorCard({ group: g, expanded, onToggle, onChanged }: {
  group: ErrorGroup
  expanded: boolean
  onToggle: () => void
  onChanged: () => void
}) {
  const { t } = useT()
  const ui = t.admin.errors
  const ago = useAgo()
  const date = useAdminDate()
  const fixed = g.open === 0

  return (
    <section className={cn('overflow-hidden rounded-2xl border bg-card', fixed ? 'border-border opacity-75' : 'border-border')}>
      <button type="button" onClick={onToggle} aria-expanded={expanded} className="flex w-full items-start gap-3 px-5 py-4 text-left transition-colors hover:bg-accent/40">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={cn('rounded-md px-1.5 py-0.5 text-xs font-semibold', SOURCE_STYLE[g.source])}>{ui.sources[g.source]}</span>
            <span className="text-sm font-semibold">{ui.kinds[g.kind] ?? g.kind}</span>
            {fixed && <span className="flex items-center gap-1 rounded-full bg-green-600/12 px-2 py-0.5 text-xs font-medium text-green-700 dark:text-green-400"><Check className="h-3 w-3" />{ui.fixed}</span>}
          </div>
          <p className="line-clamp-2 break-words font-mono text-[13px] text-foreground/85">{g.message}</p>
          <p className="text-xs text-muted-foreground">
            {ui.stats(g.count, g.users)} · {ui.last} {ago(g.last)} · {ui.first} {date(g.first, true)}
            {g.paths.length > 0 && <> · {g.paths.join(', ')}</>}
          </p>
        </div>
        <ChevronDown className={cn('mt-1 h-5 w-5 flex-shrink-0 text-muted-foreground transition-transform', expanded && 'rotate-180')} />
      </button>
      {expanded && <Occurrences group={g} onChanged={onChanged} />}
    </section>
  )
}

function Occurrences({ group: g, onChanged }: { group: ErrorGroup; onChanged: () => void }) {
  const { t } = useT()
  const ui = t.admin.errors
  const date = useAdminDate()
  const [list, setList] = useState<ErrorOccurrence[] | null | 'error'>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    fetch(`/api/admin/errors/${g.fingerprint}`)
      .then(async (res) => setList(res.ok ? ((await res.json()) as { occurrences: ErrorOccurrence[] }).occurrences : 'error'))
      .catch(() => setList('error'))
  }, [g.fingerprint])

  const setResolved = async (resolved: boolean) => {
    setBusy(true)
    await fetch(`/api/admin/errors/${g.fingerprint}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ resolved }),
    }).catch(() => {})
    setBusy(false)
    onChanged()
  }

  /** Everything needed to fix it, as text to paste into the chat with the developer */
  const copyReport = async () => {
    const latest = Array.isArray(list) ? list[0] ?? null : null
    const text = groupReport(g, latest, ui.kinds[g.kind] ?? g.kind)
    await navigator.clipboard?.writeText(text).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 3000)
  }

  return (
    <div className="space-y-4 border-t border-border bg-background/50 px-5 py-4">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={copyReport} disabled={!Array.isArray(list)}>
          {copied ? <><Check className="mr-1 h-4 w-4 text-green-600" />{ui.copied}</> : <><Copy className="mr-1 h-4 w-4" />{ui.copy}</>}
        </Button>
        {g.open > 0 ? (
          <Button size="sm" onClick={() => setResolved(true)} disabled={busy}><Check className="mr-1 h-4 w-4" />{ui.markFixed}</Button>
        ) : (
          <Button variant="outline" size="sm" onClick={() => setResolved(false)} disabled={busy}><RotateCcw className="mr-1 h-4 w-4" />{ui.reopen}</Button>
        )}
      </div>

      {list === null && <Skeleton className="h-24 rounded-xl" />}
      {list === 'error' && <p className="text-sm text-muted-foreground">{t.admin.loadError}</p>}
      {Array.isArray(list) && (
        <div className="space-y-1">
          <p className="text-[13px] font-semibold">{ui.occurrences}</p>
          <ul className="divide-y divide-border/70 rounded-xl border border-border bg-card">
            {list.map((o) => (
              <li key={o.id} className="space-y-1.5 px-4 py-3 text-sm">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="tabular-nums text-muted-foreground">{date(o.created_at, true)}</span>
                  {o.user_id ? (
                    <Link href={`/admin/users/${o.user_id}`} className="font-medium text-primary hover:underline">{o.email ?? o.user_id.slice(0, 8)}</Link>
                  ) : (
                    <span className="text-muted-foreground">{ui.anonymous}</span>
                  )}
                  {o.path && <span className="font-mono text-xs text-foreground/75">{o.path}</span>}
                  {o.user_agent && <span className="text-xs text-muted-foreground">{shortUserAgent(o.user_agent)}</span>}
                  {o.resolved_at && <Check className="h-3.5 w-3.5 text-green-600" aria-label={ui.fixed} />}
                </div>
                {o.message !== g.message && <p className="break-words font-mono text-xs text-foreground/80">{o.message}</p>}
                {(o.stack || o.context) && (
                  <details className="text-xs">
                    <summary className="cursor-pointer text-muted-foreground">{ui.details}</summary>
                    {o.context && <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-lg bg-muted p-2.5 font-mono">{JSON.stringify(o.context, null, 2)}</pre>}
                    {o.stack && <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-muted p-2.5 font-mono">{o.stack}</pre>}
                  </details>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
