'use client'

import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { useT } from '@/hooks/use-t'
import { useAdminStats } from '@/hooks/use-admin-stats'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminTitle } from '@/components/admin/shell'
import { UsersList, useSourceName } from '@/components/admin/users'
import type { AdminFunnel, AdminStats } from '@/types/admin-stats'

/** Admin overview: totals, the funnel, where people come from, AI use, who was here lately */
export default function AdminOverviewPage() {
  const { t } = useT()
  const stats = useAdminStats()

  return (
    <>
      <AdminTitle>{t.admin.nav.overview}</AdminTitle>
      {stats === null && <Loading />}
      {stats === 'error' && <p className="py-16 text-center text-sm text-muted-foreground">{t.admin.loadError}</p>}
      {stats && stats !== 'error' && <Overview stats={stats} />}
    </>
  )
}

function Loading() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  )
}

function Overview({ stats }: { stats: AdminStats }) {
  const { t } = useT()
  const sourceName = useSourceName()
  const ui = t.admin
  const tiles: [number, string][] = [
    [stats.totals.users, ui.tiles.users],
    [stats.totals.new7d, ui.tiles.new7d],
    [stats.totals.activeToday, ui.tiles.activeToday],
    [stats.totals.active7d, ui.tiles.active7d],
  ]

  return (
    <div className="space-y-4 lg:space-y-6">
      <section className="space-y-2">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {tiles.map(([n, label]) => (
            <div key={label} className="rounded-2xl border border-border bg-card px-5 py-4">
              <p className="text-3xl font-bold text-primary">{n}</p>
              <p className="text-[13px] text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>
        <p className="px-1 text-xs text-muted-foreground">{ui.learnersNote}</p>
      </section>

      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        <Funnel funnel={stats.funnel} />
        <div className="space-y-4 lg:space-y-6">
          <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
            <h2 className="text-[17px] font-semibold">{ui.sourcesTitle}</h2>
            {stats.sources.map((s) => (
              <div key={s.source} className="flex justify-between text-sm">
                <span>{s.source === '—' ? ui.sourceUnknown : sourceName(s.source)}</span>
                <span className="font-semibold tabular-nums">{s.users}</span>
              </div>
            ))}
          </section>
          <section className="space-y-2 rounded-2xl border border-border bg-card p-5">
            <h2 className="text-[17px] font-semibold">{ui.aiTitle}</h2>
            <div className="flex gap-8">
              <p><span className="text-3xl font-bold">{stats.ai.today}</span> <span className="text-[13px] text-muted-foreground">{ui.aiToday}</span></p>
              <p><span className="text-3xl font-bold">{stats.ai.last7d}</span> <span className="text-[13px] text-muted-foreground">{ui.ai7d}</span></p>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">{ui.aiNote}</p>
          </section>
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[17px] font-semibold">{ui.recentTitle}</h2>
          <Link href="/admin/users" className="flex items-center gap-0.5 text-sm font-medium text-primary">
            {ui.viewAll} <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
        <UsersList users={stats.users.slice(0, 5)} />
      </section>
    </div>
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
