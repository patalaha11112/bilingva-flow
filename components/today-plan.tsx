'use client'

import Link from 'next/link'
import { ArrowRight, Check, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useT } from '@/hooks/use-t'
import { useUser } from '@/hooks/use-user'
import { DAILY_GOALS } from '@/lib/daily-goals'
import { Button } from '@/components/ui/button'

/**
 * "Today": the home page's main card. While the day is open its main button
 * ("Start practising", then "Continue practising") leads to the first
 * unfinished task (Sentences → Back-T → Essay); once all three are done
 * it folds into one line.
 */
export function TodayPlan() {
  const { t } = useT()
  const { today } = useUser()
  const plan = t.home.plan

  const steps = [
    {
      // Straight into training, not the list
      href: '/sentences?train=1',
      title: plan.sentences,
      hint: plan.sentencesHint(today.sentencesViewed, DAILY_GOALS.sentencesViewed),
      done: today.sentencesViewed >= DAILY_GOALS.sentencesViewed,
      color: 'var(--ring-blue)',
    },
    { href: '/back-t', title: plan.backT, hint: plan.backTHint, done: today.backTranslation, color: 'var(--ring-green)' },
    { href: '/essay', title: plan.essay, hint: plan.essayHint, done: today.essay, color: 'var(--ring-purple)' },
  ]
  const doneCount = steps.filter((s) => s.done).length
  const next = steps.find((s) => !s.done)
  // Nothing done yet today: "Start"; afterwards "Continue", to the first unfinished task
  const started = today.sentencesViewed > 0 || today.backTranslation || today.essay

  if (!next) {
    return (
      <section className="rounded-2xl border border-border bg-card p-5 space-y-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-green-600 text-white">
            <Check className="h-6 w-6" strokeWidth={2.8} />
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-bold">{plan.allDone}</h2>
            <p className="text-sm text-muted-foreground">{plan.allDoneHint}</p>
          </div>
        </div>
        <Button asChild variant="outline" className="h-11">
          <Link href="/sentences">{plan.moreSentences}</Link>
        </Button>
      </section>
    )
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5 space-y-4">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[22px] font-bold tracking-tight">{plan.title}</h2>
        <span className="text-sm font-medium text-muted-foreground">{plan.progress(doneCount, steps.length)}</span>
      </div>

      <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
        {steps.map((s) => (
          <span key={s.href} className="h-1.5 rounded-full bg-muted" style={s.done ? { background: s.color } : undefined} />
        ))}
      </div>

      <Button asChild className="h-14 w-full text-base font-semibold">
        <Link href={next.href}>
          {started ? plan.continue : plan.start} <ArrowRight className="ml-1 h-5 w-5" />
        </Link>
      </Button>

      <ul>
        {steps.map((s) => (
          <li key={s.href}>
            <Link href={s.href} className="flex min-h-12 items-center gap-3 rounded-xl py-1.5 transition-colors hover:bg-accent/60">
              {s.done ? (
                <span
                  className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full"
                  style={{ background: `color-mix(in oklch, ${s.color} 18%, transparent)`, color: s.color }}
                >
                  <Check className="h-4 w-4" strokeWidth={2.8} />
                </span>
              ) : (
                <span className="h-8 w-8 flex-shrink-0 rounded-full border-2 border-border" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium">{s.title}</span>
                <span className="block text-xs text-muted-foreground">{s.hint}</span>
              </span>
              <ChevronRight className={cn('h-4 w-4 text-muted-foreground', s.done && 'opacity-50')} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
