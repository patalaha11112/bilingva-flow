'use client'

import { useEffect, useState } from 'react'
import { ListChecks, Plus, X } from 'lucide-react'
import { useT } from '@/hooks/use-t'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { LearningLang } from '@/types/database'

// ============================================
// "My goal" as a preparation plan (settings, under the goal): the real
// situations on the way to it, in order, the next one marked. The learner
// can remove steps and add their own; the plan is made by the AI on request
// (not on every autosave of the goal) or on the next goal-day set.
// ============================================

type Plan = { steps: { title: string; own: boolean }[]; next: number }
type State = 'loading' | 'none' | 'building' | 'failed' | 'ready'

export function GoalPlanCard({ goal, language }: { goal: string; language: LearningLang }) {
  const { t } = useT()
  const ui = t.goal.plan
  const [plan, setPlan] = useState<Plan | null>(null)
  const [state, setState] = useState<State>('loading')
  const [draft, setDraft] = useState('')

  // The plan for the goal as it is now; a changed goal shows "make a plan"
  useEffect(() => {
    let alive = true
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/goal-plan?language=${language}`)
        const data = res.ok ? await res.json() as { plan: Plan | null } : { plan: null }
        if (!alive) return
        setPlan(data.plan)
        setState(data.plan ? 'ready' : 'none')
      } catch {
        if (alive) setState('none')
      }
    }, 600)
    return () => { alive = false; clearTimeout(timer) }
  }, [goal, language])

  async function build() {
    setState('building')
    try {
      const res = await fetch(`/api/goal-plan?language=${language}&build=1`)
      const data = res.ok ? await res.json() as { plan: Plan | null } : { plan: null }
      setPlan(data.plan)
      setState(data.plan ? 'ready' : 'failed')
    } catch {
      setState('failed')
    }
  }

  async function save(steps: Plan['steps']) {
    const before = plan
    setPlan((p) => p && { ...p, steps })
    try {
      const res = await fetch('/api/goal-plan', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language, steps }),
      })
      if (!res.ok) throw new Error(String(res.status))
      setPlan((await res.json() as { plan: Plan }).plan)
    } catch {
      setPlan(before)
    }
  }

  function add() {
    const title = draft.trim()
    if (!title || !plan || plan.steps.some((s) => s.title === title)) return
    setDraft('')
    save([...plan.steps, { title, own: true }])
  }

  if (state === 'loading') return null

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center gap-2.5">
        <ListChecks className="h-5 w-5 text-primary" />
        <h3 className="text-[15px] font-semibold">{ui.title}</h3>
      </div>
      <p className="text-sm leading-relaxed text-foreground/80">{state === 'ready' ? ui.hint : ui.stale}</p>

      {state === 'ready' && plan && (
        <>
          <ol className="space-y-1.5">
            {plan.steps.map((step, i) => (
              <li
                key={step.title}
                className={cn(
                  'flex items-start gap-2.5 rounded-xl px-3 py-2.5',
                  i === plan.next ? 'bg-primary/10' : 'bg-muted/50'
                )}
              >
                <span className="mt-px w-5 shrink-0 text-right text-sm font-semibold tabular-nums text-muted-foreground">{i + 1}</span>
                <span className="flex-1 text-[15px] leading-snug">
                  {step.title}
                  {i === plan.next && <span className="ml-2 whitespace-nowrap rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">{ui.next}</span>}
                  {step.own && <span className="ml-2 text-[12px] text-muted-foreground">{ui.own}</span>}
                </span>
                <button
                  type="button"
                  aria-label={ui.remove}
                  onClick={() => save(plan.steps.filter((_, j) => j !== i))}
                  className="-m-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ol>
          {plan.steps.length < 16 && (
            <form onSubmit={(e) => { e.preventDefault(); add() }} className="flex gap-2">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={120}
                placeholder={ui.addPlaceholder}
                aria-label={ui.addPlaceholder}
                className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-background px-3.5 text-base outline-none focus:ring-2 focus:ring-primary/30"
              />
              <Button type="submit" variant="outline" className="h-11 shrink-0 gap-1" disabled={!draft.trim()}>
                <Plus className="h-4 w-4" />{ui.add}
              </Button>
            </form>
          )}
        </>
      )}

      {state !== 'ready' && (
        <div className="space-y-2">
          <Button className="h-11 w-full font-semibold" disabled={state === 'building'} onClick={build}>
            {state === 'building' ? ui.building : ui.build}
          </Button>
          {state === 'failed' && <p className="text-[13px] text-destructive">{ui.failed}</p>}
        </div>
      )}
    </section>
  )
}
