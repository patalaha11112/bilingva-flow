'use client'

import { cn } from '@/lib/utils'
import { useT } from '@/hooks/use-t'
import { LEVELS } from '@/core/constants'
import type { Level } from '@/types/database'

/** A1–C2 with a one-line description each */
export function LevelList({ onChoose, disabled, current }: { onChoose: (level: Level) => void; disabled?: boolean; current?: Level }) {
  const { t } = useT()
  return (
    <div className="space-y-2">
      {LEVELS.map((level) => (
        <BigOption key={level} selected={current === level} disabled={disabled} onClick={() => onChoose(level)}>
          <span className="flex h-10 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-primary/12 text-base font-bold text-primary">{level}</span>
          <span className="flex-1 text-left">
            <span className="block text-base font-semibold">{t.levels[level]}</span>
            <span className="block text-[13px] leading-snug text-muted-foreground">{t.welcome.levelDescriptions[level]}</span>
          </span>
        </BigOption>
      ))}
    </div>
  )
}

export function BigOption({ selected, disabled, onClick, children }: {
  selected?: boolean
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex min-h-16 w-full items-center gap-3.5 rounded-2xl border-[1.5px] px-4 py-3 text-left transition-colors disabled:opacity-50',
        selected ? 'border-primary bg-primary/[0.06]' : 'border-border bg-card hover:bg-accent/60'
      )}
    >
      {children}
    </button>
  )
}
