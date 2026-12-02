'use client'

import { cn } from '@/lib/utils'
import type { WeekActivity } from '@/types/database'
import { useT } from '@/hooks/use-t'
import { weekdaysShort } from '@/lib/format'

interface WeekProgressProps {
  activity: WeekActivity[]
}

export function WeekProgress({ activity }: WeekProgressProps) {
  const { locale } = useT()
  const dayLabels = weekdaysShort(locale)
  return (
    <div>
      {/* Rings */}
      {/* Seven equal columns that shrink with the screen */}
      <div className="grid grid-cols-7 gap-0.5">
        {activity.map((day, index) => {
          const dayLabel = dayLabels[index]
          return (
            <div
              key={day.date}
              className={cn(
                'flex min-w-0 flex-col items-center gap-1.5 rounded-xl px-0.5 py-2 transition-all',
                day.is_today && 'bg-primary/10'
              )}
            >
              <DayRing day={day} />
              <span className={cn(
                'text-xs',
                day.is_today ? 'font-semibold' : 'text-muted-foreground'
              )}>
                {dayLabel}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function DayRing({ day }: { day: WeekActivity }) {
  const size = 40
  const strokeWidth = size * 0.12
  const center = size / 2

  const outerRadius = (size - strokeWidth) / 2
  const middleRadius = outerRadius - strokeWidth - 2
  const innerRadius = middleRadius - strokeWidth - 2

  const circ = (r: number) => 2 * Math.PI * r

  // Outer: sentences, middle: Back-T, inner: essay
  const sentenceFill = day.sentences
  const backTFill = day.back_translation
  const essayFill = day.essay

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="aspect-square w-full max-w-10 -rotate-90"
      aria-hidden="true"
    >
      {/* Backgrounds */}
      <circle cx={center} cy={center} r={outerRadius} fill="none" stroke="currentColor" strokeWidth={strokeWidth} className="text-foreground/[0.08]" />
      <circle cx={center} cy={center} r={middleRadius} fill="none" stroke="currentColor" strokeWidth={strokeWidth} className="text-foreground/[0.08]" />
      <circle cx={center} cy={center} r={innerRadius} fill="none" stroke="currentColor" strokeWidth={strokeWidth} className="text-foreground/[0.08]" />

      {/* Active */}
      <circle
        cx={center} cy={center} r={outerRadius}
        fill="none" stroke="var(--ring-blue)" strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circ(outerRadius)}
        strokeDashoffset={sentenceFill ? 0 : circ(outerRadius)}
        className="transition-all duration-700 ease-out"
      />
      <circle
        cx={center} cy={center} r={middleRadius}
        fill="none" stroke="var(--ring-green)" strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circ(middleRadius)}
        strokeDashoffset={backTFill ? 0 : circ(middleRadius)}
        className="transition-all duration-700 ease-out delay-100"
      />
      <circle
        cx={center} cy={center} r={innerRadius}
        fill="none" stroke="var(--ring-purple)" strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circ(innerRadius)}
        strokeDashoffset={essayFill ? 0 : circ(innerRadius)}
        className="transition-all duration-700 ease-out delay-200"
      />
    </svg>
  )
}

/** Which ring is which */
export function WeekLegend() {
  const { t } = useT()
  const items = [
    { color: 'var(--ring-blue)', label: t.home.legend.sentences },
    { color: 'var(--ring-green)', label: t.home.legend.backT },
    { color: 'var(--ring-purple)', label: t.home.legend.essay },
  ]
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: i.color }} />
          {i.label}
        </span>
      ))}
    </div>
  )
}
