'use client'

import { useEffect, useState } from 'react'
import { Check, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

// ============================================
// Waiting for the AI: the stages of the work appear one by one, so the user
// sees that something is happening. The pace is approximate (the AI does not
// report progress); the last stage stays until the answer arrives.
// ============================================

const STEP_MS = 3000

/** Index of the current stage; moves on every few seconds and stops at the last */
export function useAiStep(count: number, stepMs = STEP_MS) {
  const [step, setStep] = useState(0)
  useEffect(() => {
    if (step >= count - 1) return
    const id = setTimeout(() => setStep((s) => s + 1), stepMs)
    return () => clearTimeout(id)
  }, [step, count, stepMs])
  return Math.min(step, Math.max(count - 1, 0))
}

/** Full-size waiting block: a list of stages, done ones ticked */
export function AiProgress({ steps, hint, className }: { steps: string[]; hint?: string; className?: string }) {
  const current = useAiStep(steps.length)
  return (
    <div className={cn('flex flex-col items-center gap-5 text-center', className)}>
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      <ul className="w-full max-w-[280px] space-y-2 text-left">
        {steps.slice(0, current + 1).map((text, i) => {
          const done = i < current
          return (
            <li
              key={i}
              className={cn(
                'flex items-center gap-2.5 text-sm animate-in fade-in slide-in-from-bottom-1 duration-500',
                done ? 'text-muted-foreground' : 'font-medium text-foreground'
              )}
            >
              <span className={cn(
                'flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full',
                done ? 'bg-green-500/15 text-green-600 dark:text-green-400' : 'bg-primary/10 text-primary'
              )}>
                {done ? <Check className="h-3 w-3" /> : <Loader2 className="h-3 w-3 animate-spin" />}
              </span>
              {text}
            </li>
          )
        })}
      </ul>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

/** Inline text for a button or a line: the current stage only */
export function AiStepText({ steps }: { steps: string[] }) {
  const current = useAiStep(steps.length)
  return (
    <span key={current} className="animate-in fade-in duration-500">
      {steps[current]}
    </span>
  )
}
