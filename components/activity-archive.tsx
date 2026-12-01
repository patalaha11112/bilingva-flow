'use client'

import { useState, useEffect } from 'react'
import { X, Archive, BookOpen, Repeat2, PenLine, ChevronLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import { useT } from '@/hooks/use-t'
import { useUser } from '@/hooks/use-user'
import { DAILY_GOALS } from '@/lib/daily-goals'
import { dayHeading, monthYear, parseLocalDate, toDateString, weekdaysShort } from '@/lib/format'

interface DayActivity {
  date: string
  sentences_done: number
  back_translation_done: boolean
  essay_done: boolean
}

interface ActivityArchiveProps {
  userId: string
  /** Text for the button; without it the button is an icon */
  label?: string
}

export function ActivityArchive({ userId, label }: ActivityArchiveProps) {
  const { t, locale } = useT()
  const { learningLang } = useUser()
  const [open, setOpen] = useState(false)
  const [activity, setActivity] = useState<DayActivity[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedDay, setSelectedDay] = useState<DayActivity | null>(null)

  useEffect(() => {
    if (!open) return
    fetchActivity()
  }, [open, learningLang]) // eslint-disable-line react-hooks/exhaustive-deps

  async function fetchActivity() {
    setLoading(true)
    const supabase = createClient()

    // Last 90 days
    const from = new Date()
    from.setDate(from.getDate() - 90)

    const { data } = await supabase
      .from('user_daily_activity')
      .select('date, sentences_done, back_translation_done, essay_done')
      .eq('user_id', userId)
      .eq('language', learningLang)
      .gte('date', toDateString(from))
      .order('date', { ascending: false })

    setActivity(data ?? [])
    setLoading(false)
  }

  // Grouped by month
  const grouped = groupByMonth(activity)

  return (
    <>
      {/* Archive button */}
      <button
        onClick={() => setOpen(true)}
        className={label
          ? 'h-9 rounded-lg px-1 text-[13px] font-medium text-primary hover:underline'
          : 'flex h-8 w-8 items-center justify-center rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted transition-colors'}
      >
        {label ?? <Archive className="h-4 w-4" />}
      </button>

      {/* Backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
          onClick={() => { setOpen(false); setSelectedDay(null) }}
        />
      )}

      {/* Main sheet */}
      <div className={cn(
        'fixed bottom-0 left-0 right-0 z-50 mx-auto max-w-lg rounded-t-3xl bg-background shadow-2xl transition-transform duration-300 ease-out',
        open ? 'translate-y-0' : 'translate-y-full'
      )}>
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="h-1 w-10 rounded-full bg-muted-foreground/30" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-border">
          <h2 className="text-base font-semibold">
            {t.activity.archiveTitle}
          </h2>
          <button
            onClick={() => { setOpen(false); setSelectedDay(null) }}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto max-h-[70vh] px-5 py-4 space-y-6 pb-8">
          {loading && (
            <div className="flex justify-center py-8">
              <div className="flex gap-1.5">
                {[0, 150, 300].map(d => (
                  <div key={d} className="h-2 w-2 rounded-full bg-muted-foreground/40 animate-pulse" style={{ animationDelay: `${d}ms` }} />
                ))}
              </div>
            </div>
          )}

          {!loading && activity.length === 0 && (
            <p className="text-center text-sm text-muted-foreground py-8">
              {t.activity.noData}
            </p>
          )}

          {!loading && grouped.map(({ month, year, days }) => (
            <div key={`${year}-${month}`}>
              <h3 className="text-sm font-medium text-muted-foreground mb-3">
                {monthYear(locale, year, month)}
              </h3>

              {/* Day labels */}
              <div className="grid grid-cols-7 mb-1">
                {weekdaysShort(locale).map(d => (
                  <div key={d} className="text-center text-[10px] text-muted-foreground/60">{d}</div>
                ))}
              </div>

              {/* Weeks */}
              <div className="space-y-2">
                {days.map((week, wi) => (
                  <div key={wi} className="grid grid-cols-7 gap-1">
                    {week.map((day, di) => (
                      <div key={di} className="flex justify-center">
                        {day ? (
                          <button
                            onClick={() => setSelectedDay(day)}
                            className="flex flex-col items-center gap-0.5 group"
                          >
                            <MiniRing day={day} />
                            <span className="text-[9px] text-muted-foreground/60 group-hover:text-muted-foreground transition-colors">
                              {parseLocalDate(day.date).getDate()}
                            </span>
                          </button>
                        ) : (
                          <div className="w-8" />
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Day detail sheet */}
      <div className={cn(
        'fixed bottom-0 left-0 right-0 z-[60] mx-auto max-w-lg rounded-t-3xl bg-background shadow-2xl transition-transform duration-300 ease-out',
        selectedDay ? 'translate-y-0' : 'translate-y-full'
      )}>
        <div className="flex justify-center pt-3 pb-1">
          <div className="h-1 w-10 rounded-full bg-muted-foreground/30" />
        </div>

        <div className="flex items-center gap-3 px-5 py-3 border-b border-border">
          <button
            onClick={() => setSelectedDay(null)}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-muted-foreground hover:text-foreground transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h2 className="text-base font-semibold">
            {selectedDay ? dayHeading(locale, parseLocalDate(selectedDay.date)) : ''}
          </h2>
        </div>

        {selectedDay && (
          <div className="px-5 py-4 space-y-3 pb-10">
            <DayDetailRow
              icon={<BookOpen className="h-4 w-4 text-[var(--ring-blue)]" />}
              label={t.activity.sentences}
              done={selectedDay.sentences_done >= DAILY_GOALS.sentencesViewed}
              detail={selectedDay.sentences_done > 0 ? `${selectedDay.sentences_done}/${DAILY_GOALS.sentencesViewed}` : undefined}
            />
            <DayDetailRow
              icon={<Repeat2 className="h-4 w-4 text-[var(--ring-green)]" />}
              label={t.activity.backT}
              done={selectedDay.back_translation_done}
            />
            <DayDetailRow
              icon={<PenLine className="h-4 w-4 text-[var(--ring-purple)]" />}
              label={t.activity.essay}
              done={selectedDay.essay_done}
            />
          </div>
        )}
      </div>
    </>
  )
}

// ─── Mini ring ───────────────────────────────

function MiniRing({ day }: { day: DayActivity }) {
  const size = 28
  const stroke = 3
  const center = size / 2
  const r1 = (size - stroke) / 2
  const r2 = r1 - stroke - 1.5
  const r3 = r2 - stroke - 1.5
  const c = (r: number) => 2 * Math.PI * r

  const ring1 = day.sentences_done >= DAILY_GOALS.sentencesViewed
  const ring2 = day.back_translation_done
  const ring3 = day.essay_done

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
      <circle cx={center} cy={center} r={r1} fill="none" stroke="currentColor" strokeWidth={stroke} className="text-muted/40" />
      <circle cx={center} cy={center} r={r2} fill="none" stroke="currentColor" strokeWidth={stroke} className="text-muted/40" />
      <circle cx={center} cy={center} r={r3} fill="none" stroke="currentColor" strokeWidth={stroke} className="text-muted/40" />
      {ring1 && <circle cx={center} cy={center} r={r1} fill="none" stroke="var(--ring-blue)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c(r1)} strokeDashoffset={0} />}
      {ring2 && <circle cx={center} cy={center} r={r2} fill="none" stroke="var(--ring-green)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c(r2)} strokeDashoffset={0} />}
      {ring3 && <circle cx={center} cy={center} r={r3} fill="none" stroke="var(--ring-purple)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c(r3)} strokeDashoffset={0} />}
    </svg>
  )
}

// ─── Day detail row ───────────────────────────

function DayDetailRow({ icon, label, done, detail }: {
  icon: React.ReactNode
  label: string
  done: boolean
  detail?: string
}) {
  return (
    <div className={cn(
      'flex items-center gap-3 rounded-2xl p-3.5',
      done ? 'bg-card' : 'bg-muted/40 opacity-50'
    )}>
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-background">
        {icon}
      </div>
      <span className={cn('flex-1 text-sm font-medium', !done && 'text-muted-foreground')}>
        {label}
      </span>
      {done ? (
        <div className="flex items-center gap-1.5">
          {detail && <span className="text-xs text-muted-foreground">{detail}</span>}
          <span className="text-sm text-[var(--ring-green)]">✓</span>
        </div>
      ) : (
        <span className="text-xs text-muted-foreground">—</span>
      )}
    </div>
  )
}

// ─── Helpers ─────────────────────────────────

function groupByMonth(activity: DayActivity[]) {
  if (!activity.length) return []

  const map = new Map<string, DayActivity[]>()
  activity.forEach(a => {
    const key = a.date.slice(0, 7) // YYYY-MM
    if (!map.has(key)) map.set(key, [])
    map.get(key)!.push(a)
  })

  return Array.from(map.entries()).map(([key, days]) => {
    const [year, month] = key.split('-').map(Number)

    // Month grid, Monday to Sunday
    const firstDay = new Date(year, month - 1, 1)
    const lastDay = new Date(year, month, 0)

    let startOffset = firstDay.getDay() - 1
    if (startOffset < 0) startOffset = 6

    const totalDays = lastDay.getDate()
    const cells: (DayActivity | null)[] = Array(startOffset).fill(null)

    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      const found = days.find(a => a.date === dateStr) ?? null
      // Past days without activity are shown as empty rings
      if (!found) {
        const date = parseLocalDate(dateStr)
        const today = new Date()
        today.setHours(0,0,0,0)
        cells.push(date <= today ? { date: dateStr, sentences_done: 0, back_translation_done: false, essay_done: false } : null)
      } else {
        cells.push(found)
      }
    }

    // Split into weeks
    const weeks: (DayActivity | null)[][] = []
    for (let i = 0; i < cells.length; i += 7) {
      const week = cells.slice(i, i + 7)
      while (week.length < 7) week.push(null)
      weeks.push(week)
    }

    return { month: month - 1, year, days: weeks }
  })
}
