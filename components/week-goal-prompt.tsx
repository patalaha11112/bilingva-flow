'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Target } from 'lucide-react'
import { useUser } from '@/hooks/use-user'
import { useT } from '@/hooks/use-t'
import { toDateString } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { GoalIdeas } from '@/components/learning-goal'
import { useWeeklyReports } from '@/components/weekly-report'
import { ReportDialog, reportPopupSeen } from '@/components/report-popup'

// ============================================
// "What shall we work on this week?": on the learner's first home visit of
// the week (Monday, or later if they skipped Monday) a dialog offers to edit
// "My goal" — the same text as in settings, which picks the stories and
// essay topics. Asked once a week (user_profiles.week_goal_asked = that
// Monday). If last week's full report has not been shown yet, it comes first:
// sum up the week, then choose what to work on next.
// ============================================

/** Monday of the week of `d`, as a local 'YYYY-MM-DD' */
export function mondayOf(d: Date): string {
  const m = new Date(d)
  m.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return toDateString(m)
}

/** Whether this week's question is still to be asked (null while the profile loads) */
export function useWeekGoalDue(): boolean | null {
  const { profile, isLoading } = useUser()
  if (isLoading || !profile) return null
  // Before migration 20261207120000 the column is missing: never ask (it could not be remembered)
  if (!('week_goal_asked' in profile)) return false
  const monday = mondayOf(new Date())
  if (profile.week_goal_asked && profile.week_goal_asked >= monday) return false
  // Signed up this week: they have just set their goal in the level test
  if (toDateString(new Date(profile.created_at)) >= monday) return false
  return true
}

/** The week's start on the home page: last week's report (if not seen yet), then the goal question */
export function WeekGoalPrompt({ onDone }: { onDone: () => void }) {
  const { latest, loading } = useWeeklyReports()
  const router = useRouter()
  const [reportClosed, setReportClosed] = useState(false)

  if (loading) return null

  const lastMonday = new Date()
  lastMonday.setDate(lastMonday.getDate() - 7)
  const showReport = !reportClosed && latest?.report && !latest.interim
    && latest.week_start === mondayOf(lastMonday) && !reportPopupSeen(latest)

  if (showReport && latest) {
    return (
      <ReportDialog
        report={latest}
        onClose={(open) => {
          setReportClosed(true)
          // The goal question waits until they are back on the home page
          if (open) router.push('/report')
        }}
      />
    )
  }
  return <GoalDialog onDone={onDone} />
}

function GoalDialog({ onDone }: { onDone: () => void }) {
  const { profile, updateProfile } = useUser()
  const { t } = useT()
  const ui = t.goal
  const initial = profile?.learning_goal ?? ''
  const [text, setText] = useState(initial)
  const [saving, setSaving] = useState(false)
  const marked = useRef(false)

  // Asked once: remembered as soon as it is shown, whatever the answer
  useEffect(() => {
    if (marked.current) return
    marked.current = true
    updateProfile({ week_goal_asked: mondayOf(new Date()) })
  }, [updateProfile])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onDone() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onDone])

  const changed = text.trim() !== initial.trim()

  async function save() {
    if (!changed) return onDone()
    setSaving(true)
    await updateProfile({ learning_goal: text.trim() || null })
    setSaving(false)
    onDone()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onDone}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="week-goal-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-lg space-y-4 overflow-y-auto rounded-t-3xl bg-card p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-3xl"
      >
        <div className="flex items-center gap-3.5">
          <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-primary/12">
            <Target className="h-6 w-6 text-primary" />
          </span>
          <h2 id="week-goal-title" className="text-lg font-bold leading-snug">{ui.weekTitle}</h2>
        </div>

        <p className="text-[14px] leading-relaxed text-muted-foreground">{initial ? ui.weekHint : ui.weekEmpty}</p>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={ui.placeholder}
          rows={4}
          maxLength={1000}
          aria-label={ui.title}
          className="w-full resize-y rounded-xl border border-border bg-background px-3.5 py-3 text-base leading-relaxed outline-none focus:ring-2 focus:ring-primary/30"
        />

        <GoalIdeas t={t} value={text} onChange={setText} />

        <div className="space-y-2 pt-1">
          <Button className="h-12 w-full text-base font-semibold" disabled={saving} onClick={save}>{ui.weekSave}</Button>
          <Button variant="ghost" className="h-11 w-full text-[15px]" disabled={saving} onClick={onDone}>{ui.weekKeep}</Button>
        </div>
      </div>
    </div>
  )
}
