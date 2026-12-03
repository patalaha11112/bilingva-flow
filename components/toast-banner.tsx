'use client'

import { useEffect } from 'react'
import { MessageCircle, X } from 'lucide-react'

/** A short notice at the top of the screen with one action; hides itself after a while */
export function ToastBanner({ title, text, action, closeLabel, onAction, onClose, ms = 10_000 }: {
  title: string
  closeLabel: string
  text?: string
  action: string
  onAction: () => void
  onClose: () => void
  ms?: number
}) {
  useEffect(() => {
    const id = setTimeout(onClose, ms)
    return () => clearTimeout(id)
  }, [onClose, ms])

  return (
    <div role="status" className="fixed inset-x-0 top-0 z-[60] flex justify-center px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div className="flex w-full max-w-md items-start gap-3 rounded-2xl border border-border bg-card p-3.5 shadow-lg">
        <MessageCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{title}</p>
          {text && <p className="line-clamp-2 text-[13px] text-muted-foreground">{text}</p>}
          <button onClick={onAction} className="mt-1.5 text-sm font-semibold text-primary">{action}</button>
        </div>
        <button onClick={onClose} aria-label={closeLabel} className="rounded-lg p-1 text-muted-foreground hover:bg-accent"><X className="h-4 w-4" /></button>
      </div>
    </div>
  )
}
