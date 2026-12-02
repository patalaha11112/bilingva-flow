'use client'

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useT } from '@/hooks/use-t'
import { weekRange } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { ReportBody, useWeeklyReports } from '@/components/weekly-report'
import { Skeleton } from '@/components/ui/skeleton'
import type { WeeklyReport } from '@/types/weekly-report'

export default function ReportPage() {
  const { t, locale } = useT()
  const { latest, older, loading, markAnswered } = useWeeklyReports({ history: true })

  return (
    <>
      <PageHeader
        title={latest?.interim ? t.report.interimTitle : t.report.title}
        subtitle={latest ? weekRange(locale, latest.week_start, latest.interim ? latest.through : null) : undefined}
        back
      />
      <div className="mx-auto max-w-lg space-y-3 px-4 pt-3 pb-8">
        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-6 w-2/3 rounded-lg" />
            <Skeleton className="h-32 rounded-2xl" />
            <Skeleton className="h-40 rounded-2xl" />
          </div>
        ) : !latest ? (
          <p className="py-16 text-center text-sm text-muted-foreground">{t.report.noReports}</p>
        ) : (
          <>
            <ReportBody report={latest} onAnswered={markAnswered} />

            {older.length > 0 && (
              <section className="space-y-2 pt-4">
                <h2 className="px-1 text-[17px] font-semibold">{t.report.history}</h2>
                {older.map(r => <HistoryItem key={r.id} report={r} />)}
              </section>
            )}
          </>
        )}
      </div>
    </>
  )
}

function HistoryItem({ report }: { report: WeeklyReport }) {
  const { locale } = useT()
  const [open, setOpen] = useState(false)

  return (
    <div className="rounded-2xl border border-border bg-card">
      <button onClick={() => setOpen(o => !o)} aria-expanded={open} className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left">
        <span className="flex h-10 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-primary/12 text-base font-bold text-primary">{report.level_estimate ?? '—'}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-muted-foreground">{weekRange(locale, report.week_start)}</p>
          {report.report && <p className="truncate text-[15px]">{report.report.headline}</p>}
        </div>
        <ChevronDown className={cn('h-[18px] w-[18px] text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>
      {open && <div className="px-3 pb-3"><ReportBody report={report} /></div>}
    </div>
  )
}
