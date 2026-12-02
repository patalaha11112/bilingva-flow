'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { CalendarDays, Check, ChevronRight, Sparkles, X } from 'lucide-react'
import { splitExample } from '@/lib/focus'
import { cn } from '@/lib/utils'
import { useT } from '@/hooks/use-t'
import { useUser } from '@/hooks/use-user'
import { getTimeZone, weekRange } from '@/lib/format'
import { cacheGet, cacheKey, cacheSet } from '@/lib/client-cache'
import { LEVELS } from '@/core/constants'
import { Button } from '@/components/ui/button'
import type { WeeklyReport, WeeklyStats } from '@/types/weekly-report'

// ─────────────────────────────────────────────
// Data
// ─────────────────────────────────────────────

type ReportsData = { latest: WeeklyReport | null; history: WeeklyReport[] }

/** Latest weekly report (last week's is built on the first request on or after Monday) */
export function useWeeklyReports({ history = false } = {}) {
  const { user, interfaceLang, learningLang, level, isLoading: userLoading } = useUser()
  const key = cacheKey(user?.id, 'report', learningLang, interfaceLang, level, history ? 'h' : '')
  const cached = cacheGet<ReportsData>(key)
  const [latest, setLatest] = useState<WeeklyReport | null>(cached?.latest ?? null)
  const [older, setOlder] = useState<WeeklyReport[]>(cached?.history ?? [])
  const [loading, setLoading] = useState(!cached)

  const load = useCallback(async () => {
    if (!cacheGet(key)) setLoading(true)
    try {
      const params = new URLSearchParams({ language: learningLang, interface_lang: interfaceLang, level, tz: getTimeZone() })
      if (history) params.set('history', '1')
      const res = await fetch(`/api/report?${params}`)
      if (res.ok) {
        const data = await res.json() as ReportsData
        cacheSet(key, data)
        setLatest(data.latest)
        setOlder(data.history)
      }
    } finally {
      setLoading(false)
    }
  }, [learningLang, interfaceLang, level, history, key])

  useEffect(() => {
    if (!userLoading && user) load()
  }, [userLoading, user, load])

  const markAnswered = (id: string) => {
    setLatest(r => r && r.id === id ? { ...r, level_suggestion_answered: true } : r)
    const c = cacheGet<ReportsData>(key)
    if (c?.latest?.id === id) cacheSet(key, { ...c, latest: { ...c.latest, level_suggestion_answered: true } })
    fetch('/api/report/answer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    }).catch(() => {})
  }

  return { latest, older, loading, markAnswered }
}

// ─────────────────────────────────────────────
// Home card
// ─────────────────────────────────────────────

export function WeeklyReportCard() {
  const { t, locale } = useT()
  const { latest, loading, markAnswered } = useWeeklyReports()

  if (loading || !latest) return null
  const r = latest.report

  // Too little work last week: one quiet line instead of a card
  if (!r) {
    return (
      <section className="flex items-start gap-3 rounded-2xl bg-muted/70 px-4 py-3.5">
        <CalendarDays className="mt-0.5 h-5 w-5 flex-shrink-0 text-muted-foreground" />
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold">{t.report.title} · {weekRange(locale, latest.week_start)}</h2>
          <p className="text-[13px] leading-relaxed text-muted-foreground">{t.report.insufficient}</p>
        </div>
      </section>
    )
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold">{latest.interim ? t.report.interimTitle : t.report.title}</h2>
          <p className="text-xs text-muted-foreground/70">{weekRange(locale, latest.week_start, latest.interim ? latest.through : null)}</p>
        </div>
        {latest.level_estimate && <LevelBadge level={latest.level_estimate} />}
      </div>

      <p className="text-sm font-medium leading-snug">{r.headline}</p>
      <LevelSuggestion report={latest} onAnswered={markAnswered} />

      <Link href="/report" className="flex items-center gap-0.5 text-xs font-medium text-primary w-fit">
        {t.report.details} <ChevronRight className="h-3.5 w-3.5" />
      </Link>
    </section>
  )
}

// ─────────────────────────────────────────────
// Level suggestion ("looks like you're at B1 — move up?")
// ─────────────────────────────────────────────

export function LevelSuggestion({ report, onAnswered }: { report: WeeklyReport; onAnswered: (id: string) => void }) {
  const { t } = useT()
  const { level, learningLang, updateLevel } = useUser()
  const estimate = report.level_estimate
  const r = report.report

  // Only in a full report, for a confident estimate, until answered, and while the user is still on the reported level
  if (report.interim || !r || !estimate || estimate === report.level_set || r.confidence === 'low'
      || report.level_suggestion_answered || level !== report.level_set) return null

  const up = LEVELS.indexOf(estimate) > LEVELS.indexOf(report.level_set)

  return (
    <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 space-y-2.5">
      <p className="flex items-start gap-2 text-sm">
        <Sparkles className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
        {up ? t.report.suggestUp(estimate) : t.report.suggestDown(estimate)}
      </p>
      <div className="flex gap-2">
        <Button size="sm" onClick={async () => { await updateLevel(learningLang, estimate); onAnswered(report.id) }}>
          {t.report.move(estimate)}
        </Button>
        <Button size="sm" variant="outline" onClick={() => onAnswered(report.id)}>
          {t.report.stay}
        </Button>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────
// Full report
// ─────────────────────────────────────────────

export function ReportBody({ report, onAnswered }: { report: WeeklyReport; onAnswered?: (id: string) => void }) {
  const { t } = useT()
  const r = report.report

  return (
    <div className="space-y-3">
      {r ? (
        <>
          {/* Headline and level */}
          <Card>
            {report.interim && <p className="text-[13px] font-medium text-primary">{t.report.interimNote}</p>}
            <p className="text-[17px] font-semibold leading-snug">{r.headline}</p>
            <div className="flex items-center gap-3.5 border-t border-border/60 pt-3.5">
              {report.level_estimate && <LevelBadge level={report.level_estimate} large />}
              <div className="min-w-0">
                <p className="text-[15px] font-semibold">{report.interim ? t.report.levelSoFar : t.report.levelNow}</p>
                <p className="text-[13px] text-muted-foreground">{t.report.levelChosen(report.level_set)}</p>
              </div>
            </div>
            <p className="text-[15px] leading-relaxed text-foreground/85">{r.level_comment}</p>
            {r.confidence === 'low' && <p className="text-[13px] text-muted-foreground">{t.report.lowConfidence}</p>}
            {onAnswered && <LevelSuggestion report={report} onAnswered={onAnswered} />}
          </Card>

          <StatsGrid stats={report.stats} />

          {r.strengths.length > 0 && (
            <Card>
              <Title>{t.report.strengths}</Title>
              {r.strengths.map((s, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <Check className="mt-1 h-4 w-4 flex-shrink-0 text-green-700 dark:text-green-400" strokeWidth={2.8} />
                  <span className="space-y-0.5">
                    <span className="block text-[15px] font-medium">{s.title}</span>
                    <span className="block text-sm italic text-muted-foreground">{s.example}</span>
                  </span>
                </div>
              ))}
            </Card>
          )}

          {r.focus_areas.length > 0 && (
            <section className="rounded-2xl border border-border bg-card px-5 pt-5 pb-2">
              <Title>{report.interim ? t.report.focusInterim : t.report.focus}</Title>
              <p className="mb-1.5 text-[13px] text-muted-foreground">{t.report.focusHint}</p>
              {r.focus_areas.map((f, i) => {
                const { wrong, right } = splitExample(f)
                return (
                  <div key={i} className="space-y-1.5 border-t border-border/60 py-3">
                    <p className="text-[15px] font-semibold">{f.title}</p>
                    {f.why && <p className="text-sm leading-relaxed text-foreground/80">{f.why}</p>}
                    {wrong && (
                      <p className="flex items-start gap-2 text-sm text-muted-foreground">
                        <X className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-red-600 dark:text-red-400" strokeWidth={2.6} />
                        <span className="line-through decoration-red-600/70">{wrong}</span>
                      </p>
                    )}
                    <p className="flex items-start gap-2 text-sm font-medium">
                      <Check className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-green-700 dark:text-green-400" strokeWidth={2.8} />
                      <span>{right}</span>
                    </p>
                  </div>
                )
              })}
            </section>
          )}

          {r.known.length > 0 && (
            <Card>
              <Title>{t.report.known}</Title>
              <div className="flex flex-wrap gap-2">
                {r.known.map((k, i) => (
                  <span key={i} className="rounded-full bg-green-600/10 px-3 py-1.5 text-sm text-green-900 dark:text-green-200">{k}</span>
                ))}
              </div>
            </Card>
          )}

          {r.encouragement && (
            <p className="flex gap-2.5 px-1 pt-1 text-sm leading-relaxed text-foreground/80">
              <Sparkles className="mt-0.5 h-[18px] w-[18px] flex-shrink-0 text-primary" />
              {r.encouragement}
            </p>
          )}
        </>
      ) : (
        <>
          <p className="rounded-2xl bg-muted/70 px-4 py-3.5 text-sm leading-relaxed text-muted-foreground">{t.report.insufficient}</p>
          <StatsGrid stats={report.stats} />
        </>
      )}
    </div>
  )
}

function StatsGrid({ stats }: { stats: WeeklyStats }) {
  const { t } = useT()
  const keys = ['days_active', 'days_complete', 'sets_completed', 'back_translations', 'back_translation_avg', 'essays', 'essay_avg'] as const
  return (
    <Card>
      <Title>{t.report.stats}</Title>
      <div className="grid grid-cols-2 gap-2">
        {keys.map(k => (
          <div key={k} className="rounded-xl bg-muted/60 px-3 py-2.5">
            <p className="text-xl font-bold tabular-nums">{stats[k] ?? '—'}</p>
            <p className="text-xs leading-snug text-muted-foreground">{t.report.statLabels[k]}</p>
          </div>
        ))}
      </div>
    </Card>
  )
}

function LevelBadge({ level, large }: { level: string; large?: boolean }) {
  return (
    <span className={cn(
      'flex-shrink-0 rounded-xl bg-primary text-primary-foreground font-bold tracking-tight',
      large ? 'px-3 py-1.5 text-2xl' : 'px-2.5 py-1 text-base'
    )}>
      {level}
    </span>
  )
}

function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <section className={cn('space-y-3 rounded-2xl border border-border bg-card p-5', className)}>{children}</section>
}

function Title({ children }: { children: React.ReactNode }) {
  return <h2 className="text-[17px] font-semibold">{children}</h2>
}
