'use client'

import { useEffect, useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useT } from '@/hooks/use-t'
import { shrinkImage } from '@/lib/image-shrink'
import { SUPPORT_MAX_IMAGES, type SupportMessage } from '@/types/support'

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
            {m.images.length > 0 && (
              <div className={cn('mb-1 flex max-w-[85%] flex-wrap gap-1.5', own && 'justify-end')}>
                {m.images.map((src) => (
                  <a key={src} href={src} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-border">
                    {/* Signed links to private files: next/image can't optimise them */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt="" className="h-36 w-auto max-w-[240px] object-cover" />
                  </a>
                ))}
              </div>
            )}
            {m.body && (
              <div className={cn(
                'max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed',
                own ? 'rounded-br-md bg-primary text-primary-foreground' : 'rounded-bl-md border border-border bg-card'
              )}>
                {m.body}
              </div>
            )}
            <p className="mt-1 px-1 text-[11px] text-muted-foreground">{own ? labels.mine : labels.theirs} · {formatDate(m.created_at)}</p>
          </div>
        )
      })}
      <div ref={end} />
    </div>
  )
}

/**
 * Message box: text, up to SUPPORT_MAX_IMAGES screenshots (shrunk in the
 * browser, uploaded on send). Enter sends, Shift+Enter is a new line. `send` gets the text and
 * the uploaded paths and returns whether it worked.
 */
export function ChatComposer({ uploadUrl, send, placeholder }: {
  uploadUrl: string
  send: (body: string, attachments: string[]) => Promise<boolean>
  placeholder: string
}) {
  const { t } = useT()
  const ui = t.support
  const [text, setText] = useState('')
  const [files, setFiles] = useState<{ file: File; preview: string }[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const picker = useRef<HTMLInputElement>(null)

  const pick = async (list: FileList | null) => {
    if (!list) return
    setError('')
    const room = SUPPORT_MAX_IMAGES - files.length
    if (list.length > room) setError(ui.maxImages(SUPPORT_MAX_IMAGES))
    const picked = await Promise.all([...list].slice(0, room).map(async (f) => {
      try {
        const small = await shrinkImage(f)
        return { file: small, preview: URL.createObjectURL(small) }
      } catch {
        setError(ui.imageFailed)
        return null
      }
    }))
    setFiles((cur) => [...cur, ...picked.filter((p): p is { file: File; preview: string } => !!p)])
    if (picker.current) picker.current.value = ''
  }

  const remove = (i: number) => setFiles((cur) => {
    URL.revokeObjectURL(cur[i].preview)
    return cur.filter((_, j) => j !== i)
  })

  const submit = async () => {
    if ((!text.trim() && files.length === 0) || busy) return
    setBusy(true)
    setError('')
    try {
      const paths: string[] = []
      for (const { file } of files) {
        const form = new FormData()
        form.append('file', file)
        const res = await fetch(uploadUrl, { method: 'POST', body: form })
        if (!res.ok) throw new Error('upload')
        paths.push(((await res.json()) as { path: string }).path)
      }
      if (await send(text.trim(), paths)) {
        files.forEach((f) => URL.revokeObjectURL(f.preview))
        setFiles([])
        setText('')
      } else {
        setError(ui.error)
      }
    } catch {
      setError(ui.imageFailed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      {error && <p className="text-[13px] text-red-600 dark:text-red-400">{error}</p>}
      {files.length > 0 && (
        <div className="flex gap-2">
          {files.map((f, i) => (
            <div key={f.preview} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f.preview} alt="" className="h-16 w-16 rounded-lg border border-border object-cover" />
              <button onClick={() => remove(i)} aria-label={ui.removeImage} className="absolute -right-1.5 -top-1.5 rounded-full bg-foreground p-0.5 text-background">
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="flex items-end gap-2">
        <input ref={picker} type="file" accept="image/*" multiple hidden onChange={(e) => pick(e.target.files)} />
        <button
          onClick={() => picker.current?.click()}
          disabled={files.length >= SUPPORT_MAX_IMAGES || busy}
          aria-label={ui.attach}
          title={ui.attach}
          className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl border border-border bg-card text-muted-foreground hover:text-foreground disabled:opacity-40"
        >
          <ImagePlus className="h-5 w-5" />
        </button>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends, Shift+Enter starts a new line (not while an input method is composing a word)
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              submit()
            }
          }}
          enterKeyHint="send"
          placeholder={placeholder}
          rows={2}
          maxLength={4000}
          className="min-h-12 flex-1 resize-none rounded-2xl border border-border bg-card px-4 py-3 text-[15px] outline-none focus:border-primary"
        />
        <button
          onClick={submit}
          disabled={(!text.trim() && files.length === 0) || busy}
          className="h-12 rounded-2xl bg-primary px-5 text-[15px] font-semibold text-primary-foreground disabled:opacity-50"
        >
          {ui.send}
        </button>
      </div>
    </div>
  )
}
