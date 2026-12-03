'use client'

import { useEffect, useState } from 'react'
import { useT } from '@/hooks/use-t'
import { useUser } from '@/hooks/use-user'
import { getLearningLanguage } from '@/lib/languages'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import type { AdminFunnel, AdminStats, AdminUserRow } from '@/types/admin-stats'

type State = { status: 'loading' } | { status: 'forbidden' } | { status: 'error' } | { status: 'ok'; stats: AdminStats }

/** Admin-only: who uses the app, how far they get, and roughly how much AI it costs */
export default function AdminPage() {
  const { t } = useT()
  const { user, isLoading } = useUser()
  const [state, setState] = useState<State>({ status: 'loading' })
  const ui = t.admin

  useEffect(() => {
    if (isLoading || !user) return
    fetch('/api/admin/stats')
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) return setState({ status: 'forbidden' })
        if (!res.ok) return setState({ status: 'error' })
        setState({ status: 'ok', stats: await res.json() as AdminStats })
      })
      .catch(() => setState({ status: 'error' }))
  }, [isLoading, user])

  return (
    <>
      <PageHeader title={ui.title} subtitle={ui.subtitle} back />
      <div className="mx-auto max-w-lg space-y-3 px-4 pt-3 pb-8">
        {state.status === 'loading' && (
          <div className="space-y-3">
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-56 rounded-2xl" />
            <Skeleton className="h-40 rounded-2xl" />
          </div>
        )}
        {state.status === 'forbidden' && <p className="py-16 text-center text-sm text-muted-foreground">{ui.forbidden}</p>}
        {state.status === 'error' && <p className="py-16 text-center text-sm text-muted-foreground">{ui.loadError}</p>}
        {state.status === 'ok' && <Stats stats={state.stats} />}
      </div>
    </>
  )
}

function Stats({ stats }: { stats: AdminStats }) {
  const { t } = useT()
  const ui = t.admin
  const tiles: [number, string][] = [
    [stats.totals.users, ui.tiles.users],
    [stats.totals.new7d, ui.tiles.new7d],
    [stats.totals.activeToday, ui.tiles.activeToday],
    [stats.totals.active7d, ui.tiles.active7d],
  ]

  return (
    <>
      <section className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          {tiles.map(([n, label]) => (
            <div key={label} className="rounded-2xl border border-border bg-card px-4 py-3.5">
              <p className="text-2xl font-bold text-primary">{n}</p>
              <p className="text-[13px] text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>
        <p className="px-1 text-xs text-muted-foreground">{ui.learnersNote}</p>
      </section>

      <Funnel funnel={stats.funnel} />

      <section className="space-y-2 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-[17px] font-semibold">{ui.aiTitle}</h2>
        <div className="flex gap-6">
          <p><span className="text-2xl font-bold">{stats.ai.today}</span> <span className="text-[13px] text-muted-foreground">{ui.aiToday}</span></p>
          <p><span className="text-2xl font-bold">{stats.ai.last7d}</span> <span className="text-[13px] text-muted-foreground">{ui.ai7d}</span></p>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">{ui.aiNote}</p>
      </section>

      <h2 className="px-1 pt-3 text-[17px] font-semibold">{ui.usersTitle} · {stats.users.length}</h2>
      {stats.users.map((u) => <UserCard key={u.id} user={u} />)}
    </>
  )
}

function Funnel({ funnel }: { funnel: AdminFunnel }) {
  const { t } = useT()
  const ui = t.admin
  const steps = (Object.keys(ui.funnel) as (keyof AdminFunnel)[]).map((k) => [ui.funnel[k], funnel[k]] as const)
  const top = Math.max(1, funnel.registered)

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-[17px] font-semibold">{ui.funnelTitle}</h2>
      {steps.map(([label, n]) => (
        <div key={label} className="space-y-1">
          <div className="flex justify-between text-sm">
            <span>{label}</span>
            <span className="font-semibold tabular-nums">{n} <span className="font-normal text-muted-foreground">· {Math.round((n / top) * 100)}%</span></span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            <div className="h-full rounded-full bg-primary" style={{ width: `${(n / top) * 100}%` }} />
          </div>
        </div>
      ))}
    </section>
  )
}

function UserCard({ user: u }: { user: AdminUserRow }) {
  const { t, locale } = useT()
  const ui = t.admin
  const date = (iso: string | null, time = false) => {
    if (!iso) return '—'
    const d = iso.length === 10 ? new Date(`${iso}T12:00:00`) : new Date(iso)
    return d.toLocaleString(locale, time ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' })
  }
  const numbers: [string | number, string][] = [
    [u.activeDays, ui.user.activeDays],
    [u.fullDays, ui.user.fullDays],
    [`${u.sentencesUnderstood}/${u.sentencesOpened}`, ui.user.sentences],
    [u.backTDone, ui.user.backT],
    [u.essays, ui.user.essays],
  ]

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <p className="mr-1 min-w-0 truncate text-[15px] font-semibold">{u.email}</p>
        {u.isAdmin && <span className="rounded-full bg-primary/12 px-2 py-0.5 text-[11px] font-semibold text-primary">{ui.user.admin}</span>}
        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">{u.provider}</span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {u.languages.map((l) => (
          <span key={l.language} className={cn('rounded-full border px-2 py-0.5 text-xs', l.active ? 'border-primary/40 bg-primary/[0.06] font-medium' : 'border-border text-muted-foreground')}>
            {getLearningLanguage(l.language as Parameters<typeof getLearningLanguage>[0])?.flag ?? l.language} {l.level}
          </span>
        ))}
        {u.levelTests > 0 && <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">{ui.user.tests(u.levelTests)}</span>}
        {u.aboutMe && <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">{ui.user.aboutMe}</span>}
      </div>

      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[13px]">
        <dt className="text-muted-foreground">{ui.user.registered}</dt><dd>{date(u.createdAt)}</dd>
        <dt className="text-muted-foreground">{ui.user.lastSeen}</dt><dd>{date(u.lastSeenAt, true)}</dd>
        <dt className="text-muted-foreground">{ui.user.lastActive}</dt><dd>{date(u.lastActiveDay)}</dd>
        <dt className="text-muted-foreground">{ui.user.lastSignIn}</dt><dd>{date(u.lastSignInAt, true)}</dd>
      </dl>

      <div className="grid grid-cols-5 gap-1 border-t border-border/60 pt-3 text-center">
        {numbers.map(([n, label]) => (
          <div key={label}>
            <p className="text-base font-bold tabular-nums">{n}</p>
            <p className="text-[10px] leading-tight text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>
      {(u.backTAvg !== null || u.essayAvg !== null) && (
        <p className="text-xs text-muted-foreground">{ui.user.averages(u.backTAvg ?? '—', u.essayAvg ?? '—')}</p>
      )}
    </section>
  )
}
