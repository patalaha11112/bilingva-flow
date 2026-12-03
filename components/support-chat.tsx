'use client'

import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import type { SupportMessage } from '@/types/support'

/**
 * Messages as chat bubbles. `mine` is the side of whoever is looking:
 * the learner in the app, the team in the admin panel.
 */
export function ChatMessages({ messages, mine, labels, formatDate }: {
  messages: SupportMessage[]
  mine: 'user' | 'admin'
  labels: { mine: string; theirs: string }
  formatDate: (iso: string) => string
}) {
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [messages.length])

  return (
    <div className="space-y-3">
      {messages.map((m) => {
        const own = m.author === mine
        return (
          <div key={m.id} className={cn('flex flex-col', own ? 'items-end' : 'items-start')}>
            <div className={cn(
              'max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed',
              own ? 'rounded-br-md bg-primary text-primary-foreground' : 'rounded-bl-md border border-border bg-card'
            )}>
              {m.body}
            </div>
            <p className="mt-1 px-1 text-[11px] text-muted-foreground">{own ? labels.mine : labels.theirs} · {formatDate(m.created_at)}</p>
          </div>
        )
      })}
      <div ref={end} />
    </div>
  )
}

/** Message box with a send button; Ctrl/Cmd+Enter sends */
export function ChatInput({ value, onChange, onSend, placeholder, sendLabel, busy }: {
  value: string
  onChange: (v: string) => void
  onSend: () => void
  placeholder: string
  sendLabel: string
  busy: boolean
}) {
  return (
    <div className="flex items-end gap-2">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) onSend() }}
        placeholder={placeholder}
        rows={2}
        maxLength={4000}
        className="min-h-12 flex-1 resize-none rounded-2xl border border-border bg-card px-4 py-3 text-[15px] outline-none focus:border-primary"
      />
      <button
        onClick={onSend}
        disabled={!value.trim() || busy}
        className="h-12 rounded-2xl bg-primary px-5 text-[15px] font-semibold text-primary-foreground disabled:opacity-50"
      >
        {sendLabel}
      </button>
    </div>
  )
}
