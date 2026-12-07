'use client'

import { cn } from '@/lib/utils'
import { useT } from '@/hooks/use-t'
import type { Gender } from '@/types/database'

// ============================================
// Gender and birth year/month (all optional): the same controls in settings,
// in the level test and in the one-time window on the home page.
// ============================================

export type Persona = { gender: Gender | null; birth_year: number | null; birth_month: number | null }

export function PersonaFields({ value, onChange }: { value: Persona; onChange: (update: Partial<Persona>) => void }) {
  const { t, locale } = useT()
  const ui = t.settings.persona
  const thisYear = new Date().getFullYear()
  const years = Array.from({ length: thisYear - 5 - 1930 + 1 }, (_, i) => thisYear - 5 - i)
  const monthName = (m: number) => new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date(2000, m - 1, 1))
  const selectClass = 'h-11 rounded-xl border border-border bg-background px-3 text-[15px] outline-none focus:ring-2 focus:ring-primary/30'

  const chip = (gender: Gender | null, label: string) => (
    <button
      type="button"
      onClick={() => onChange({ gender })}
      aria-pressed={value.gender === gender}
      className={cn(
        'flex flex-1 items-center justify-center rounded-xl border px-2 py-2.5 text-sm font-medium transition-all active:scale-[0.97]',
        value.gender === gender
          ? 'border-primary bg-primary text-primary-foreground shadow-sm'
          : 'border-border bg-background text-foreground/75 hover:bg-accent hover:text-foreground'
      )}
    >
      {label}
    </button>
  )

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-sm font-semibold">{ui.gender}</p>
        <div className="flex gap-2">
          {chip('female', ui.female)}
          {chip('male', ui.male)}
          {chip(null, ui.notSaid)}
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-sm font-semibold">{ui.birth}</p>
        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label={ui.year}
            value={value.birth_year ?? ''}
            onChange={(e) => onChange(e.target.value ? { birth_year: Number(e.target.value) } : { birth_year: null, birth_month: null })}
            className={selectClass}
          >
            <option value="">{ui.year}</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <select
            aria-label={ui.month}
            value={value.birth_month ?? ''}
            disabled={!value.birth_year}
            onChange={(e) => onChange({ birth_month: e.target.value ? Number(e.target.value) : null })}
            className={cn(selectClass, 'disabled:opacity-50')}
          >
            <option value="">{ui.month}</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
          </select>
        </div>
      </div>
    </div>
  )
}

/** The saved values, or all empty */
export const personaFrom = (p: Partial<Persona> | null | undefined): Persona => ({
  gender: p?.gender ?? null, birth_year: p?.birth_year ?? null, birth_month: p?.birth_month ?? null,
})
