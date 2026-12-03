'use client'

import { useEffect, useRef } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react'
import { useT } from '@/hooks/use-t'

/**
 * Full-screen image viewer (lightbox) over the current page.
 * Radix Dialog gives the accessibility basics: focus is trapped inside and
 * returns to the thumbnail on close, Esc closes, the page behind doesn't scroll,
 * screen readers hear a dialog. On top: ←/→ keys, swipe on phones, neighbours
 * preloaded, a strip of thumbnails at the bottom when there is more than one,
 * and a link to the original for zooming in.
 */
export function ImageViewer({ images, index, onIndexChange, onClose }: {
  images: string[]
  /** The open image, or null when closed */
  index: number | null
  onIndexChange: (i: number) => void
  onClose: () => void
}) {
  const { t } = useT()
  const ui = t.support.viewer
  const touchX = useRef<number | null>(null)
  const open = index !== null && index < images.length
  const total = images.length
  const many = total > 1

  const go = (step: number) => {
    if (index === null || !many) return
    onIndexChange((index + step + total) % total)
  }

  // Load the neighbours ahead so flipping is instant
  useEffect(() => {
    if (index === null || !many) return
    for (const i of [index - 1, index + 1]) {
      const img = new Image()
      img.src = images[(i + total) % total]
    }
  }, [index, images, many, total])

  return (
    <Dialog.Root open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/90" />
        <Dialog.Content
          className="fixed inset-0 z-[60] flex flex-col outline-none"
          aria-describedby={undefined}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1) }
            if (e.key === 'ArrowRight') { e.preventDefault(); go(1) }
          }}
          onTouchStart={(e) => { touchX.current = e.touches[0].clientX }}
          onTouchEnd={(e) => {
            if (touchX.current === null) return
            const dx = e.changedTouches[0].clientX - touchX.current
            touchX.current = null
            if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
          }}
        >
          <Dialog.Title className="sr-only">
            {open ? (many ? ui.counter(index + 1, total) : ui.alt(index + 1)) : ''}
          </Dialog.Title>

          <div className="flex items-center justify-between gap-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-white">
            <span className="px-2 text-sm tabular-nums text-white/80" aria-hidden="true">
              {open && many ? ui.counter(index + 1, total) : ''}
            </span>
            <div className="flex items-center gap-1">
              {open && (
                <a
                  href={images[index]}
                  target="_blank"
                  rel="noreferrer"
                  className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white"
                  aria-label={ui.original}
                  title={ui.original}
                >
                  <ExternalLink className="h-5 w-5" />
                </a>
              )}
              <Dialog.Close
                className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white"
                aria-label={t.support.close}
              >
                <X className="h-6 w-6" />
              </Dialog.Close>
            </div>
          </div>

          {/* A tap on the dark area around the picture closes it */}
          <div className={`relative flex min-h-0 flex-1 items-center justify-center px-2 sm:px-16 ${many ? 'pb-2' : 'pb-[max(1rem,env(safe-area-inset-bottom))]'}`} onClick={onClose}>
            {open && (
              // Signed links to private files: next/image can't optimise them
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={images[index]}
                src={images[index]}
                alt={ui.alt(index + 1)}
                onClick={(e) => e.stopPropagation()}
                className="max-h-full max-w-full select-none rounded-lg object-contain"
                draggable={false}
              />
            )}
            {many && (
              <>
                <NavButton side="left" label={ui.prev} onClick={() => go(-1)} />
                <NavButton side="right" label={ui.next} onClick={() => go(1)} />
              </>
            )}
          </div>

          {many && open && <Thumbnails images={images} index={index} label={ui.counter} onPick={onIndexChange} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function NavButton({ side, label, onClick }: { side: 'left' | 'right'; label: string; onClick: () => void }) {
  const Icon = side === 'left' ? ChevronLeft : ChevronRight
  return (
    <button
      type="button"
      aria-label={label}
      onClick={(e) => { e.stopPropagation(); onClick() }}
      className={`absolute top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white sm:flex ${side === 'left' ? 'left-3' : 'right-3'}`}
    >
      <Icon className="h-7 w-7" />
    </button>
  )
}

/** The chat's images in a row under the picture; the open one is highlighted and kept in view */
function Thumbnails({ images, index, label, onPick }: {
  images: string[]
  index: number
  label: (n: number, total: number) => string
  onPick: (i: number) => void
}) {
  const active = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    active.current?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  }, [index])

  return (
    <div className="flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="flex max-w-full gap-2 overflow-x-auto px-1 py-1 [scrollbar-width:none]">
        {images.map((src, i) => (
          <button
            key={src}
            ref={i === index ? active : undefined}
            type="button"
            onClick={() => onPick(i)}
            aria-label={label(i + 1, images.length)}
            aria-current={i === index ? 'true' : undefined}
            className={`h-14 w-14 flex-shrink-0 overflow-hidden rounded-lg transition focus-visible:outline-2 focus-visible:outline-white ${
              i === index ? 'opacity-100 ring-2 ring-white' : 'opacity-50 hover:opacity-80'
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" loading="lazy" draggable={false} className="h-full w-full object-cover" />
          </button>
        ))}
      </div>
    </div>
  )
}
