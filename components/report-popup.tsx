'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { PartyPopper } from 'lucide-react'
import { useUser } from '@/hooks/use-user'
import { useT } from '@/hooks/use-t'
import { getTimeZone, toDateString, weekRange } from '@/lib/format'
import { DAILY_GOALS } from '@/lib/daily-goals'
import { Button } from '@/components/ui/button'
import type { WeeklyReport } from '@/types/weekly-report'

// ============================================
// "Your weekly summary is ready": once the day's three tasks are done on
// Wednesday (interim report) or Sunday (full report), the report is built in
// the background and pops up on whatever screen the learner is on. Each kind
// is shown once (weekly_reports.popup_seen).
// ============================================

const WEDNESDAY = 3
const SUNDAY = 0

function mondayOf(d: Date): string {
  const m = new Date(d)
  m.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return toDateString(m)
}

export function ReportPopup() {
  const { user, today, learningLang, interfaceLang, level } = useUser()
  const router = useRouter()
  const [report, setReport] = useState<WeeklyReport | null>(null)
  const tried = useRef<string | null>(null)

  const dayComplete = today.sentencesViewed >= DAILY_GOALS.sentencesViewed && today.backTranslation && today.essay

  useEffect(() => {
    if (!user || !dayComplete) return
    const now = new Date()
    const weekday = now.getDay()
    if (weekday !== WEDNESDAY && weekday !== SUNDAY) return
    // One try per day and language in this session (a failed AI call is retried on the next visit)
    const key = `${user.id}:${learningLang}:${toDateString(now)}`
    if (tried.current === key) return
    tried.current = key

    const params = new URLSearchParams({ language: learningLang, interface_lang: interfaceLang, level, tz: getTimeZone() })
    // Builds the report if it is due (10–25 s), then returns the latest one
    fetch(`/api/report?${params}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { latest: WeeklyReport | null } | null) => {
        const latest = data?.latest
        if (!latest?.report || latest.week_start !== mondayOf(now)) return
        const kind = latest.interim ? 'interim' : 'full'
        // Wednesday: the interim one; Sunday: only the full one
        if (weekday === SUNDAY && kind !== 'full') return
        if (reportPopupSeen(latest)) return
        setReport(latest)
      })
      .catch(() => {})
  }, [user, dayComplete, learningLang, interfaceLang, level])

  if (!report?.report) return null
  return (
    <ReportDialog
      report={report}
      onClose={(open) => {
        setReport(null)
        if (open) router.push('/report')
      }}
    />
  )
}

/** Reports whose popup was closed in this session (the cached /api/report answer still says otherwise) */
const seenHere = new Set<string>()

export function reportPopupSeen(report: WeeklyReport): boolean {
  const kind = report.interim ? 'interim' : 'full'
  return report.popup_seen === kind || seenHere.has(`${report.id}:${kind}`)
}

/** The "your weekly summary is ready" dialog; closing it marks the report's popup as seen */
export function ReportDialog({ report, onClose }: { report: WeeklyReport; onClose: (openFull: boolean) => void }) {
  const { t, locale } = useT()

  function close(open = false) {
    const kind = report.interim ? 'interim' : 'full'
    seenHere.add(`${report.id}:${kind}`)
    fetch('/api/report/seen', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: report.id, kind }),
    }).catch(() => {})
    onClose(open)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!report.report) return null
  const ui = t.report
  const interim = report.interim
  const s = report.stats

  const stats: [number, string][] = [
    [s.days_active, ui.statLabels.days_active],
    [s.back_translations, ui.statLabels.back_translations],
    [s.essays, ui.statLabels.essays],
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={() => close()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-popup-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg space-y-4 rounded-t-3xl bg-card p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-3xl"
      >
        <div className="flex items-center gap-3.5">
          <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-primary/12">
            <PartyPopper className="h-6 w-6 text-primary" />
          </span>
          <div className="min-w-0">
            <h2 id="report-popup-title" className="text-lg font-bold leading-snug">
              {interim ? ui.popupInterimTitle : ui.popupFullTitle}
            </h2>
            <p className="text-[13px] text-muted-foreground">
              {interim ? ui.interimTitle : ui.title} · {weekRange(locale, report.week_start, interim ? report.through : null)}
            </p>
          </div>
        </div>

        <p className="rounded-2xl bg-primary/[0.06] px-4 py-3.5 text-[15px] font-medium leading-relaxed">{report.report.headline}</p>

        <div className="grid grid-cols-3 gap-2">
          {stats.map(([n, label]) => (
            <div key={label} className="rounded-xl border border-border px-2 py-2.5 text-center">
              <p className="text-xl font-bold text-primary">{n}</p>
              <p className="text-[11px] leading-tight text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>

        {!interim && report.level_estimate && (
          <p className="text-sm text-muted-foreground">{ui.levelNow}: <b className="font-semibold text-foreground">{report.level_estimate}</b></p>
        )}

        <div className="space-y-2 pt-1">
          <Button className="h-12 w-full text-base font-semibold" onClick={() => close(true)}>{ui.readFull}</Button>
          <Button variant="ghost" className="h-11 w-full text-[15px]" onClick={() => close()}>{ui.later}</Button>
        </div>
      </div>
    </div>
  )
}
