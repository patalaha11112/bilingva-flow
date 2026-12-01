import { Fragment } from 'react'
import { Volume2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import type { GlossChunk } from '@/types/back-translation'

/**
 * A sentence split into chunks, each with its translation written under the
 * start of the chunk (as in the printed workbook). Each chunk is a two-line
 * column, so the sentence wraps only between chunks. A long translation wraps
 * inside its own column (up to ~18ch wide) and never overlaps the next chunk.
 */
export function GlossSentence({
  chunks,
  showGloss = true,
  lang,
  glossLang,
  highlight,
  className,
}: {
  chunks: GlossChunk[]
  showGloss?: boolean
  /** BCP 47 code of the sentence language, for screen readers and hyphenation */
  lang?: string
  /** BCP 47 code of the translations */
  glossLang?: string
  /** Chunks to mark (e.g. where a back translation differs) */
  highlight?: boolean[]
  className?: string
}) {
  return (
    <p lang={lang} className={cn('flex flex-wrap items-start gap-x-[0.4em] gap-y-2 leading-tight', className)}>
      {chunks.map((c, i) => (
        <span key={i} className="inline-flex flex-col items-start">
          <span className={cn('text-[17px] font-semibold text-foreground', highlight?.[i] && 'rounded bg-green-600/15 px-0.5 -mx-0.5')}>{c.text}</span>
          {showGloss && (
            <span lang={glossLang} className="mt-0.5 max-w-[18ch] text-[11px] italic leading-snug text-muted-foreground">
              {c.translation}
            </span>
          )}
        </span>
      ))}
    </p>
  )
}

/**
 * The sentence as plain text with each chunk underlined; tapping a chunk opens
 * its translation and, when there is one, a short grammar note. Used where the
 * user should first try to understand the sentence on their own.
 */
export function TapGlossSentence({
  chunks,
  lang,
  glossLang,
  onSpeak,
  listenLabel,
  className,
}: {
  chunks: GlossChunk[]
  lang?: string
  glossLang?: string
  /** Speaks a chunk; shows a listen button in the popover */
  onSpeak?: (text: string) => void
  listenLabel?: string
  className?: string
}) {
  return (
    <p lang={lang} className={cn('text-[17px] font-semibold leading-relaxed text-foreground', className)}>
      {chunks.map((c, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="inline rounded-sm text-left underline decoration-primary/50 decoration-solid decoration-[1.5px] underline-offset-[5px] transition-colors hover:decoration-primary data-[state=open]:bg-primary/10 data-[state=open]:decoration-primary"
              >
                {c.text}
              </button>
            </PopoverTrigger>
            <PopoverContent side="top" className="w-auto max-w-[280px] space-y-1.5 rounded-xl p-3">
              <div className="flex items-start justify-between gap-3">
                <p lang={glossLang} className="text-sm font-semibold">{c.translation}</p>
                {onSpeak && (
                  <button
                    type="button"
                    onClick={() => onSpeak(c.text)}
                    aria-label={listenLabel}
                    className="mt-0.5 text-muted-foreground transition-colors hover:text-primary"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {c.explanation && <p lang={glossLang} className="text-xs leading-relaxed text-foreground/80">📝 {c.explanation}</p>}
              {c.tip && <p lang={glossLang} className="text-xs leading-relaxed text-foreground/70">💡 {c.tip}</p>}
            </PopoverContent>
          </Popover>
        </Fragment>
      ))}
    </p>
  )
}
