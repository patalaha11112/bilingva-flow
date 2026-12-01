'use client'

import { useState, useEffect } from 'react'
import { Volume2, X } from 'lucide-react'
import { useUser } from '@/hooks/use-user'
import { useT } from '@/hooks/use-t'
import { getAlphabetData, type Letter, type Digraph } from '@/core/alphabet-data'
import { cn } from '@/lib/utils'
import { getLearningLanguage, localized } from '@/lib/languages'
import { speak, stopSpeaking } from '@/lib/speech'
import { PageHeader } from '@/components/page-header'

export default function AlphabetPage() {
  const { interfaceLang, learningLang } = useUser()
  const { t } = useT()

  const [selected, setSelected] = useState<Letter | Digraph | null>(null)
  const [speaking, setSpeaking] = useState(false)

  const alphabetData = getAlphabetData(learningLang)

  const say = (text: string) =>
    speak(text, learningLang, {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
    })

  useEffect(() => {
    setSelected(null)
  }, [learningLang])

  // Translations are hidden when the interface language is the language being learned
  const showTranslation = interfaceLang !== learningLang


  if (!alphabetData) {
    return (
      <>
        <PageHeader title={t.home.alphabetTitle} back />
        <div className="mx-auto max-w-lg px-4 py-20 text-center">
          <p className="text-sm text-muted-foreground">{t.alphabet.noAlphabet}</p>
        </div>
      </>
    )
  }

  const close = () => {
    stopSpeaking()
    setSpeaking(false)
    setSelected(null)
  }

  return (
    <>
      <PageHeader title={localized(alphabetData.title, interfaceLang)} subtitle={t.alphabet.subtitle} back />

      <div className={cn('mx-auto max-w-lg space-y-3 px-4 pt-3', selected ? 'pb-[58vh]' : 'pb-6')}>
        <p className="flex items-center gap-2 px-0.5 text-[13px] text-foreground/80">
          <span className="h-3.5 w-3.5 rounded border border-primary/35 bg-primary/12" aria-hidden="true" />
          {t.alphabet.legend}
        </p>

        <div className="grid grid-cols-7 gap-1.5">
          {alphabetData.letters.map((l) => (
            <LetterButton
              key={l.letter}
              letter={l.letter}
              name={l.name}
              isSpecial={!!l.isSpecial}
              isSelected={selected?.letter === l.letter}
              onClick={() => setSelected(l)}
            />
          ))}
        </div>

        {/* Digraphs */}
        <div className="space-y-1 px-0.5 pt-2">
          <h2 className="text-sm font-semibold">{t.alphabet.digraphs}</h2>
          <p className="text-[13px] text-muted-foreground">{localized(alphabetData.digraphNote, interfaceLang)}</p>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {alphabetData.digraphs.map((d) => (
            <LetterButton
              key={d.letter}
              letter={d.letter}
              name={d.name}
              isSpecial
              isSelected={selected?.letter === d.letter}
              onClick={() => setSelected(d)}
            />
          ))}
        </div>
      </div>

      {/* Explanation: a sheet over the grid, so it is always in view */}
      {selected && (
        <section
          aria-label={selected.letter}
          className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 animate-in slide-in-from-bottom-6 fade-in duration-200"
        >
          <div className="mx-auto max-h-[55vh] max-w-lg overflow-y-auto rounded-t-3xl border-t border-border bg-card px-5 pt-2.5 pb-5 shadow-[0_-8px_24px_rgba(34,26,20,0.12)]">
            <span className="mx-auto mb-3 block h-1 w-10 rounded-full bg-border" aria-hidden="true" />
            <div className="flex items-center gap-3.5">
              <span className="min-w-[52px] text-[52px] font-extrabold leading-none text-primary">{selected.letter}</span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <button onClick={() => say(selected.name)} className="flex items-center gap-1.5 text-lg font-semibold">
                  {selected.name} <Volume2 className="h-4 w-4 text-primary" aria-label={t.alphabet.playName} />
                </button>
                <p className="text-[15px] text-muted-foreground">{t.alphabet.soundsLike} «{localized(selected.sound, interfaceLang)}»</p>
              </div>
              <button
                onClick={() => say(selected.letter)}
                aria-label={t.alphabet.playLetter}
                className={cn('flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform', speaking && 'scale-95')}
              >
                <Volume2 className="h-[22px] w-[22px]" />
              </button>
              <button onClick={close} aria-label={t.alphabet.close} className="-mr-2 flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent">
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-3.5 text-[15px] leading-relaxed">{localized(selected.how, interfaceLang)}</p>

            {selected.examples.length > 0 && (
              <ul className="mt-2 border-t border-border/60">
                {selected.examples.map((ex) => (
                  <li key={ex.word} className="border-b border-border/60">
                    <button onClick={() => say(ex.word)} className="flex min-h-11 w-full items-center gap-3 text-left">
                      <Volume2 className="h-4 w-4 flex-shrink-0 text-primary" />
                      <b className="text-base font-semibold">{ex.word}</b>
                      {showTranslation && (ex.tr[interfaceLang] ?? ex.tr.en) && (
                        <span className="text-[15px] text-muted-foreground">— {ex.tr[interfaceLang] ?? ex.tr.en}</span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {selected.tip && (
              <p className="mt-3 rounded-xl bg-primary/10 px-3 py-2.5 text-sm leading-relaxed text-foreground/85">
                {localized(selected.tip, interfaceLang)}
              </p>
            )}
          </div>
        </section>
      )}
    </>
  )
}

// ─────────────────────────────────────────────
// Letter / Digraph button
// ─────────────────────────────────────────────

function LetterButton({
  letter,
  name,
  isSpecial,
  isSelected,
  onClick,
}: {
  letter: string
  name: string
  isSpecial: boolean
  isSelected: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={isSelected}
      className={cn(
        'flex h-[52px] select-none flex-col items-center justify-center gap-px rounded-xl border transition-colors duration-150',
        isSelected
          ? 'border-primary bg-primary text-primary-foreground'
          : isSpecial
            ? 'border-primary/35 bg-primary/12 hover:bg-primary/20'
            : 'border-border bg-card hover:bg-accent'
      )}
    >
      <span className="text-[19px] font-bold leading-none">{letter}</span>
      <span className={cn('max-w-full truncate px-0.5 text-[10px] leading-tight', isSelected ? 'text-primary-foreground/85' : 'text-muted-foreground')}>
        {name}
      </span>
    </button>
  )
}
