'use client'

import { useState } from 'react'
import { Check, ChevronDown, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Messages } from '@/locales'

// ============================================
// "My goal" ideas: a few popular goals as chips and many more behind
// "More ideas". A tap adds the goal to the text on its own line; a second tap
// takes it out. The learner can always write their own words instead.
// ============================================

const lines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean)

/** Adds the idea as a new line, or removes it when it is already there */
export function toggleGoal(text: string, idea: string): string {
  const current = lines(text)
  const has = current.some((l) => l.toLowerCase() === idea.toLowerCase())
  return has
    ? current.filter((l) => l.toLowerCase() !== idea.toLowerCase()).join('\n')
    : [...current, idea].join('\n')
}

export function GoalIdeas({ t, value, onChange }: { t: Messages; value: string; onChange: (text: string) => void }) {
  const ui = t.goal
  const [open, setOpen] = useState(false)
  const chosen = new Set(lines(value).map((l) => l.toLowerCase()))

  const chip = (idea: string) => {
    const on = chosen.has(idea.toLowerCase())
    return (
      <button
        key={idea}
        type="button"
        onClick={() => onChange(toggleGoal(value, idea))}
        aria-pressed={on}
        className={cn(
          'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1.5 text-left text-sm leading-snug transition-colors',
          on ? 'border-primary bg-primary/12 font-medium text-foreground' : 'border-border bg-background text-foreground/85 hover:border-primary/60'
        )}
      >
        {on ? <Check className="h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={2.8} /> : <Plus className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
        {idea}
      </button>
    )
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap gap-2">{ui.popular.map(chip)}</div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex h-9 items-center gap-1 text-sm font-semibold text-primary"
      >
        {open ? ui.less : ui.more}
        <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-3">
          {ui.groups.map((g) => (
            <div key={g.title} className="space-y-1.5">
              <p className="text-[13px] font-semibold text-muted-foreground">{g.title}</p>
              <div className="flex flex-wrap gap-2">{g.items.map(chip)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
