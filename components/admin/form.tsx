'use client'

import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import { CONTENT_LANGS, SITE_LANGS, type ContentLang } from '@/lib/site/config'

// Form pieces shared by the admin editors

export const inputClass = 'w-full rounded-xl border border-border bg-background px-3 text-[15px] outline-none transition-colors focus:border-primary'

export function Card({ title, children, className }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('space-y-4 rounded-2xl border border-border bg-card p-5', className)}>
      {title && <h2 className="text-[17px] font-semibold">{title}</h2>}
      {children}
    </section>
  )
}

export function Field({ label, hint, htmlFor, action, children }: {
  label: string
  hint?: string
  htmlFor?: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="text-[13px] font-medium">{label}</label>
        {action}
      </div>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

/** A text box that grows with its text */
export function AutoTextarea({ value, onChange, minRows = 2, className, ...rest }: {
  value: string
  onChange: (v: string) => void
  minRows?: number
} & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'>) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + 2}px`
  }, [value])
  return (
    <textarea
      ref={ref}
      rows={minRows}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(inputClass, 'resize-none py-2.5 leading-relaxed', className)}
      {...rest}
    />
  )
}

/** EN · RU · ES · DE, with a dot on the languages open on the site */
export function LangTabs({ value, onChange, names, liveLabel }: {
  value: ContentLang
  onChange: (l: ContentLang) => void
  names: Record<ContentLang, string>
  liveLabel: string
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="tablist">
      {CONTENT_LANGS.map((l) => {
        const live = SITE_LANGS.includes(l)
        return (
          <button
            key={l}
            type="button"
            role="tab"
            aria-selected={value === l}
            onClick={() => onChange(l)}
            title={live ? liveLabel : undefined}
            className={cn(
              'flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition-colors',
              value === l ? 'border-primary bg-primary/10 font-semibold text-primary' : 'border-border text-foreground/80 hover:bg-accent'
            )}
          >
            {live && <span className="h-1.5 w-1.5 rounded-full bg-green-600" aria-hidden="true" />}
            {names[l]}
          </button>
        )
      })}
    </div>
  )
}

/** Asks before leaving the page with unsaved changes */
export function useLeaveGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return
    const onLeave = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [dirty])
}
