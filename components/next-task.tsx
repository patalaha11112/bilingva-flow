'use client'

import Link from 'next/link'
import { Check, ChevronRight, PartyPopper } from 'lucide-react'
import { useT } from '@/hooks/use-t'
import { useUser } from '@/hooks/use-user'
import { DAILY_GOALS } from '@/lib/daily-goals'
import { Button } from '@/components/ui/button'

// ============================================
// Shown on a task page once that task is done for today: leads to the first
// unfinished task of the daily path, or congratulates when all are done.
// ============================================

export type DayTask = 'sentences' | 'backT' | 'essay'

const ORDER: { task: DayTask; href: string }[] = [
  { task: 'sentences', href: '/sentences' },
  { task: 'backT', href: '/back-t' },
  { task: 'essay', href: '/essay' },
]

/** Today's tasks done; `current` counts as done when the page knows it is */
export function useDayTasks(current?: DayTask, currentDone = false) {
  const { today } = useUser()
  const done: Record<DayTask, boolean> = {
    sentences: today.sentencesViewed >= DAILY_GOALS.sentencesViewed,
    backT: today.backTranslation,
    essay: today.essay,
  }
  if (current && currentDone) done[current] = true
  return done
}

export function NextTask({ current, done: currentDone = false, note }: {
  current: DayTask
  /** The page's own knowledge that the task is done (today's data may lag) */
  done?: boolean
  /** An extra line under the title */
  note?: string
}) {
  const { t } = useT()
  const ui = t.dayFlow
  const done = useDayTasks(current, currentDone)
  if (!done[current]) return null

  const next = ORDER.find((s) => !done[s.task])

  if (!next) {
    return (
      <section className="space-y-1 rounded-2xl border border-green-500/20 bg-green-500/10 p-4 text-center animate-in fade-in duration-500">
        <PartyPopper className="mx-auto h-6 w-6 text-green-600 dark:text-green-400" />
        <p className="font-semibold text-green-700 dark:text-green-400">{ui.allDoneTitle}</p>
        <p className="text-sm text-foreground/80">{ui.allDoneText}</p>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </section>
    )
  }

  return (
    <section className="space-y-3 rounded-2xl border border-green-500/20 bg-green-500/10 p-4 animate-in fade-in duration-500">
      <div className="space-y-0.5">
        <p className="flex items-center gap-2 text-sm font-semibold text-green-700 dark:text-green-400">
          <Check className="h-4 w-4" /> {ui.done[current]}
        </p>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </div>
      <Button asChild className="h-12 w-full text-base">
        <Link href={next.href}>
          {ui.goTo[next.task]} <ChevronRight className="ml-1 h-4 w-4" />
        </Link>
      </Button>
    </section>
  )
}
