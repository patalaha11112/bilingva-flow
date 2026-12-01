'use client'

import Link from 'next/link'
import { ArrowRight, Check } from 'lucide-react'
import { useT } from '@/hooks/use-t'
import { useUser } from '@/hooks/use-user'
import { DAILY_GOALS } from '@/lib/daily-goals'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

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

export function NextTask({ current, done: currentDone = false, note, boxed = false }: {
  current: DayTask
  /** The page's own knowledge that the task is done (today's data may lag) */
  done?: boolean
  /** An extra line under the title */
  note?: string
  /** Draw it as a card of its own */
  boxed?: boolean
}) {
  const { t } = useT()
  const ui = t.dayFlow
  const done = useDayTasks(current, currentDone)
  if (!done[current]) return null

  const next = ORDER.find((s) => !done[s.task])

  return (
    <section className={cn('space-y-3.5 animate-in fade-in duration-500', boxed && 'rounded-2xl border border-border bg-card p-4')}>
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-green-600 text-white">
          <Check className="h-[18px] w-[18px]" strokeWidth={2.8} />
        </span>
        <div className="min-w-0">
          <p className="text-[15px] font-semibold">{next ? ui.done[current] : ui.allDoneTitle}</p>
          {(note || !next) && <p className="text-[13px] text-muted-foreground">{next ? note : ui.allDoneText}</p>}
        </div>
      </div>
      {next && (
        <Button asChild className="h-14 w-full text-base font-semibold">
          <Link href={next.href}>
            {ui.goTo[next.task]} <ArrowRight className="ml-1 h-5 w-5" />
          </Link>
        </Button>
      )}
    </section>
  )
}
