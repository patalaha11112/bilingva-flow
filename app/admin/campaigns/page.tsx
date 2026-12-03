'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useT } from '@/hooks/use-t'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminTitle, useAdminDate } from '@/components/admin/shell'
import { campaignStatus } from '@/components/admin/campaign-status'
import type { CampaignWithStats } from '@/types/campaign'

const STATUS_STYLE = {
  active: 'bg-green-600/12 text-green-700 dark:text-green-400',
  scheduled: 'bg-primary/12 text-primary',
  paused: 'bg-muted text-muted-foreground',
  ended: 'bg-muted text-muted-foreground',
}

/** Promotions: status, who they are for, and how they do */
export default function CampaignsPage() {
  const { t } = useT()
  const date = useAdminDate()
  const [list, setList] = useState<CampaignWithStats[] | null | 'error'>(null)
  const ui = t.admin.camp

  useEffect(() => {
    fetch('/api/admin/campaigns')
      .then(async (res) => setList(res.ok ? ((await res.json()) as { campaigns: CampaignWithStats[] }).campaigns : 'error'))
      .catch(() => setList('error'))
  }, [])

  return (
    <>
      <AdminTitle action={<Button asChild><Link href="/admin/campaigns/new"><Plus className="mr-1 h-4 w-4" />{ui.new}</Link></Button>}>
        {ui.title}
      </AdminTitle>
      {list === null && <Skeleton className="h-48 rounded-2xl" />}
      {list === 'error' && <p className="py-16 text-center text-sm text-muted-foreground">{t.admin.loadError}</p>}
      {Array.isArray(list) && list.length === 0 && (
        <p className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">{ui.empty}</p>
      )}
      {Array.isArray(list) && list.length > 0 && (
        <div className="grid gap-3 lg:grid-cols-2">
          {list.map((c) => {
            const status = campaignStatus(c)
            const conv = c.stats.shown ? Math.round((c.stats.clicked / c.stats.shown) * 100) : 0
            return (
              <Link key={c.id} href={`/admin/campaigns/${c.id}`} className="block space-y-2 rounded-2xl border border-border bg-card p-5 transition-colors hover:bg-accent/40">
                <div className="flex items-center gap-2">
                  <p className="min-w-0 flex-1 truncate font-semibold">{c.name}</p>
                  <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', STATUS_STYLE[status])}>{ui.status[status]}</span>
                </div>
                <p className="truncate text-sm text-foreground/80">{c.heading}</p>
                <p className="text-xs text-muted-foreground">
                  {ui.mode[c.audience.mode]} · {ui.frequency[c.frequency]}{c.frequency === 'every_n' ? ` (${c.every_days})` : ''} · {date(c.starts_at)}{c.ends_at ? ` – ${date(c.ends_at)}` : ''}
                </p>
                <p className="text-[13px]">
                  {ui.stats(c.stats.shown, c.stats.clicked, c.stats.dismissed)}
                  {c.stats.shown > 0 && <span className="text-muted-foreground"> · {ui.conversion(conv)}</span>}
                </p>
              </Link>
            )
          })}
        </div>
      )}
    </>
  )
}
