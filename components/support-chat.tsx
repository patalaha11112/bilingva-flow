'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useT } from '@/hooks/use-t'
import { shrinkImage } from '@/lib/image-shrink'
import { ImageViewer } from '@/components/image-viewer'
import { SUPPORT_MAX_IMAGES, SUPPORT_ORIGINAL_MAX_BYTES, type SupportMessage } from '@/types/support'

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
  const { t } = useT()
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [messages.length])
  // Every image in the chat, in order: the viewer flips through all of them
  const gallery = useMemo(() => messages.flatMap((m) => m.images), [messages])
  const [viewing, setViewing] = useState<number | null>(null)

  return (
    <div className="space-y-3">
      {messages.map((m) => {
        const own = m.author === mine
        return (
          <div key={m.id} className={cn('flex flex-col', own ? 'items-end' : 'items-start')}>
            {m.images.length > 0 && (
              <div className={cn('mb-1 flex max-w-[85%] flex-wrap gap-1.5', own && 'justify-end')}>
                {m.images.map((src) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setViewing(gallery.indexOf(src))}
                    aria-label={t.support.viewer.open}
                    className="block cursor-zoom-in overflow-hidden rounded-xl border border-border transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {/* Signed links to private files: next/image can't optimise them */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt="" loading="lazy" className="h-36 w-auto max-w-[240px] object-cover" />
                  </button>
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
      <ImageViewer images={gallery} index={viewing} onIndexChange={setViewing} onClose={() => setViewing(null)} />
    </div>
  )
}

/**
 * Message box: text, up to SUPPORT_MAX_IMAGES screenshots (shrunk in the
 * browser, uploaded on send): from the button, dragged in, or pasted.
 * Enter sends, Shift+Enter is a new line. `send` gets the text and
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

  const [dragging, setDragging] = useState(false)

  /** From the picker, a drop or a paste: images only, up to the limit */
  const pick = async (list: FileList | File[] | null) => {
    const all = [...(list ?? [])].filter((f) => f.type.startsWith('image/'))
    // Huge originals would freeze a phone while shrinking
    const images = all.filter((f) => f.size <= SUPPORT_ORIGINAL_MAX_BYTES)
    setError(images.length < all.length ? ui.imageTooBig(SUPPORT_ORIGINAL_MAX_BYTES / 1024 / 1024) : '')
    if (!images.length) return
    const room = SUPPORT_MAX_IMAGES - files.length
    if (images.length > room) setError(ui.maxImages(SUPPORT_MAX_IMAGES))
    if (room <= 0) return
    const picked = await Promise.all(images.slice(0, room).map(async (f) => {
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
        if (res.status === 429) {
          const { code } = await res.json().catch(() => ({})) as { code?: string }
          setError(code === 'storage' ? ui.storageFull : ui.uploadLimit)
          return
        }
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

  // Dropped anywhere on the page (a Mac screenshot thumbnail, a file from Finder or Explorer)
  const pickRef = useRef(pick)
  useEffect(() => { pickRef.current = pick })
  useEffect(() => {
    const hasImages = (e: DragEvent) => [...(e.dataTransfer?.items ?? [])].some((i) => i.kind === 'file' && i.type.startsWith('image/'))
    let depth = 0
    const enter = (e: DragEvent) => { if (hasImages(e)) { depth++; setDragging(true) } }
    const over = (e: DragEvent) => { if (hasImages(e)) e.preventDefault() }
    const leave = () => { depth = Math.max(0, depth - 1); if (!depth) setDragging(false) }
    const drop = (e: DragEvent) => {
      if (!hasImages(e)) return
      e.preventDefault()
      depth = 0
      setDragging(false)
      pickRef.current(e.dataTransfer?.files ?? null)
    }
    window.addEventListener('dragenter', enter)
    window.addEventListener('dragover', over)
    window.addEventListener('dragleave', leave)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('dragenter', enter)
      window.removeEventListener('dragover', over)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('drop', drop)
    }
  }, [])

  return (
    <div className="space-y-2">
      {dragging && (
        <div className="pointer-events-none fixed inset-3 z-[70] flex items-center justify-center rounded-3xl border-2 border-dashed border-primary bg-background/80 backdrop-blur-sm">
          <p className="flex items-center gap-2 text-lg font-semibold text-primary"><ImagePlus className="h-6 w-6" /> {ui.dropHere}</p>
        </div>
      )}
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
          onPaste={(e) => {
            // A screenshot from the clipboard (Ctrl/Cmd+V)
            const images = [...e.clipboardData.files].filter((f) => f.type.startsWith('image/'))
            if (images.length) { e.preventDefault(); pick(images) }
          }}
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
