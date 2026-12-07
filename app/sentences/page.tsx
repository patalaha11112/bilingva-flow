'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Volume2, ArrowRight, Check, ChevronLeft, ChevronRight, Loader2, MoreHorizontal, Plus } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { useUser } from '@/hooks/use-user'
import { useSentences } from '@/hooks/use-sentences'
import { useT } from '@/hooks/use-t'
import { cn } from '@/lib/utils'
import { getLearningLanguage, type LearningLang } from '@/lib/languages'
import { speak } from '@/lib/speech'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { SentenceWithParts, SentencePart, Level, UserSentence } from '@/types/database'
import { AiProgress, AiStepText } from '@/components/ai-progress'
import { NextTask, useDayTasks } from '@/components/next-task'
import { PageHeader } from '@/components/page-header'

// ─────────────────────────────────────────────
// MAIN PAGE
// ─────────────────────────────────────────────

export default function SentencesPage() {
  const router = useRouter()
  const { user, interfaceLang: lang, learningLang: language, level, isLoading: userLoading, refetch: refetchUser } = useUser()
  const [mode, setMode] = useState<'list' | 'train'>('list')
  const [trainIndex, setTrainIndex] = useState(0)
  // Went through the whole set in this visit: today's goal is met even before the server count arrives
  const [trainedNow, setTrainedNow] = useState(false)
  // Training opened on one sentence (not from the start) doesn't count as going through the set
  const [fromStart, setFromStart] = useState(true)

  useEffect(() => {
    if (!userLoading && !user) router.push('/login')
  }, [userLoading, user, router])


  // ?train=1 (the home page's main button): open training right away, once
  const autoTrain = useRef(typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('train') === '1')

  const {
    sentences,
    userProgress,
    isLoading,
    isGenerating,
    error,
    set,
    limitReached,
    markPartUnderstood,
    markAllUnderstood,
    markViewed,
    addMoreSentences,
    skipSet,
    refetch,
  } = useSentences({
    language,
    level,
    interfaceLanguage: lang,
    enabled: !userLoading && !!user,
  })

  useEffect(() => {
    if (!autoTrain.current || isLoading || isGenerating || sentences.length === 0) return
    autoTrain.current = false
    // Back from training lands on the list, not on training again
    router.replace('/sentences')
    setTrainIndex(0)
    setFromStart(true)
    setMode('train')
  }, [isLoading, isGenerating, sentences.length, router])

  if (userLoading || isLoading) return <SentencesSkeleton />

  if (error) return <ErrorState message={error} onRetry={refetch} />

  if (isGenerating) return <GeneratingState level={level} />

  if (mode === 'train') {
    return (
      <TrainView
        sentences={sentences}
        currentIndex={trainIndex}
        userProgress={userProgress}
        level={level}
        onMarkPart={markPartUnderstood}
        onMarkAll={markAllUnderstood}
        onViewed={markViewed}
        onNext={() => {
          if (trainIndex < sentences.length - 1) {
            setTrainIndex(prev => prev + 1)
          } else {
            setMode('list')
            setTrainIndex(0)
            if (fromStart) setTrainedNow(true)
            refetchUser({ silent: true })
          }
        }}
        onBack={() => {
          setMode('list')
          setTrainIndex(0)
        }}
      />
    )
  }

  return (
    <ListView
      sentences={sentences}
      userProgress={userProgress}
      level={level}
      language={language}
      isGenerating={isGenerating}
      setSize={set?.size ?? sentences.length}
      setMax={set?.max ?? 10}
      completedToday={!!set?.completedToday}
      trainedNow={trainedNow}
      limitReached={limitReached}
      onStartTrain={() => {
        setTrainIndex(0)
        setFromStart(true)
        setMode('train')
      }}
      onOpen={(i) => {
        setTrainIndex(i)
        setFromStart(i === 0)
        setMode('train')
      }}
      onAddMore={addMoreSentences}
      onSkip={skipSet}
    />
  )
}

// ─────────────────────────────────────────────
// LIST VIEW — the current set
// ─────────────────────────────────────────────

function ListView({
  sentences,
  userProgress,
  level,
  language,
  isGenerating,
  setSize,
  setMax,
  completedToday,
  trainedNow,
  limitReached,
  onStartTrain,
  onOpen,
  onAddMore,
  onSkip,
}: {
  sentences: SentenceWithParts[]
  userProgress: Record<string, Pick<UserSentence, 'understood_parts' | 'all_understood'> | undefined>
  level: Level
  language: LearningLang
  isGenerating: boolean
  setSize: number
  setMax: number
  completedToday: boolean
  trainedNow: boolean
  limitReached: boolean
  onStartTrain: () => void
  /** Opens one sentence of the set in training */
  onOpen: (index: number) => void
  onAddMore: () => void
  onSkip: () => void
}) {
  const { t } = useT()
  const ui = t.sentences
  const canAddMore = setSize < setMax && !limitReached
  const trained = useDayTasks('sentences', trainedNow).sentences
  const rows = sentences.map((sentence) => {
    const understood = userProgress[sentence.id]?.understood_parts?.length ?? 0
    const total = sentence.sentence_parts?.length ?? 0
    return { sentence, understood, total, full: !!userProgress[sentence.id]?.all_understood }
  })
  const fullCount = rows.filter((r) => r.full).length

  return (
    <>
      <PageHeader
        title={ui.title}
        subtitle={<>{getLearningLanguage(language).flag} {ui.setLabel(level)}</>}
        action={
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <button
                disabled={isGenerating || limitReached}
                aria-label={ui.skipSet}
                className="flex h-11 w-11 items-center justify-center rounded-xl transition-colors hover:bg-accent disabled:opacity-40"
              >
                <MoreHorizontal className="h-6 w-6" />
              </button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{ui.skipConfirmTitle}</AlertDialogTitle>
                <AlertDialogDescription>{ui.skipConfirmText}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t.common.cancel}</AlertDialogCancel>
                <AlertDialogAction onClick={onSkip}>{ui.skipSet}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        }
      />

      <div className="mx-auto max-w-lg space-y-3 px-4 pt-3 pb-6">

        {/* Summary and the one main action */}
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-baseline justify-between">
            <span className="text-[15px] font-semibold">{ui.fullyUnderstood}</span>
            <span className="text-[15px] font-semibold">{t.home.plan.progress(fullCount, rows.length)}</span>
          </div>
          <div className="flex gap-1.5" aria-hidden="true">
            {rows.map((r) => (
              <span key={r.sentence.id} className={cn('h-1.5 flex-1 rounded-full', r.full ? 'bg-green-600' : 'bg-muted')} />
            ))}
          </div>

          {trained ? (
            <div className="space-y-2">
              <NextTask current="sentences" done note={completedToday ? ui.setComplete : undefined} />
              <Button variant="outline" className="h-11 w-full" onClick={onStartTrain} disabled={sentences.length === 0}>
                {ui.trainAgain}
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              <Button className="h-14 w-full text-base font-semibold" onClick={onStartTrain} disabled={sentences.length === 0}>
                {ui.train} <ArrowRight className="ml-1 h-5 w-5" />
              </Button>
              <p className="text-center text-[13px] text-muted-foreground">{ui.trainHint}</p>
            </div>
          )}
        </section>

        {/* The set */}
        <ul className="rounded-2xl border border-border bg-card px-4 py-1">
          {rows.map(({ sentence, understood, total, full }, i) => (
            <li key={sentence.id} className="border-t border-border/60 first:border-t-0">
              <button onClick={() => onOpen(i)} className="-mx-1 flex w-[calc(100%+0.5rem)] items-center gap-3.5 rounded-xl px-1 py-3.5 text-left transition-colors hover:bg-accent/50">
              {full ? (
                <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-green-600 text-white">
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                </span>
              ) : (
                <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-muted text-[13px] font-semibold text-muted-foreground">
                  {i + 1}
                </span>
              )}
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-base font-medium leading-snug">{sentence.sentence_text}</p>
                {total > 0 && (
                  <div className="flex items-center gap-2">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-green-600 transition-all duration-500"
                        style={{ width: `${(understood / total) * 100}%` }}
                      />
                    </div>
                    <span className="whitespace-nowrap text-xs text-muted-foreground">
                      {full ? ui.understood : ui.understoodParts(understood, total)}
                    </span>
                  </div>
                )}
              </div>
              <ChevronRight className="h-[18px] w-[18px] flex-shrink-0 text-muted-foreground/60" />
              </button>
            </li>
          ))}
        </ul>

        {/* Add more / Limit reached */}
        {canAddMore ? (
          <button
            onClick={onAddMore}
            disabled={isGenerating}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-border text-[15px] font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <AiStepText steps={ui.generatingSteps} />
              </>
            ) : (
              <><Plus className="h-[18px] w-[18px]" /> {ui.addMore}</>
            )}
          </button>
        ) : (
          <p className="px-4 py-2 text-center text-sm text-muted-foreground">
            {limitReached ? ui.dailyLimitReached : ui.setMaxReached}
          </p>
        )}
      </div>
    </>
  )
}

// ─────────────────────────────────────────────
// TRAIN VIEW — one sentence at a time
// ─────────────────────────────────────────────

function TrainView({
  sentences,
  currentIndex,
  userProgress,
  level,
  onMarkPart,
  onMarkAll,
  onViewed,
  onNext,
  onBack,
}: {
  sentences: SentenceWithParts[]
  currentIndex: number
  userProgress: Record<string, Pick<UserSentence, 'understood_parts' | 'all_understood'> | undefined>
  level: Level
  onMarkPart: (sentenceId: string, partId: string) => Promise<void>
  onMarkAll: (sentenceId: string) => Promise<void>
  onViewed: (sentenceId: string) => void
  onNext: () => void
  onBack: () => void
}) {
  const { t } = useT()
  const ui = t.sentences
  const sentence = sentences[currentIndex]
  const [showBreakdown, setShowBreakdown] = useState(false)
  const isLastSentence = currentIndex === sentences.length - 1

  // Reset breakdown when sentence changes
  useEffect(() => {
    setShowBreakdown(false)
  }, [currentIndex])

  if (!sentence) return null

  const progress = userProgress[sentence.id]
  const understoodIds = new Set<string>(progress?.understood_parts ?? [])
  const parts = [...(sentence.sentence_parts ?? [])].sort(
    (a, b) => a.order_index - b.order_index
  )

  const understoodCount = parts.filter(p => understoodIds.has(p.id)).length
  const isLowLevel = ['A1', 'A2', 'B1'].includes(level)


  return (
    <div className="mx-auto max-w-lg px-4 pb-40">

      {/* Progress through the set */}
      <header className="flex items-center gap-3 pt-3.5 pb-2">
        <button
          onClick={onBack}
          aria-label={t.common.back}
          className="-ml-2.5 flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-accent"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
        <div className="flex flex-1 gap-1" aria-hidden="true">
          {sentences.map((s, i) => (
            <span key={s.id} className={cn('h-[5px] flex-1 rounded-full', i <= currentIndex ? 'bg-primary' : 'bg-muted')} />
          ))}
        </div>
        <span className="min-w-11 text-right text-sm font-semibold text-muted-foreground">
          {t.home.plan.progress(currentIndex + 1, sentences.length)}
        </span>
      </header>

      {/* The sentence */}
      <section className="space-y-2 px-1 pt-3 pb-4">
        <h1 className="text-[27px] font-bold leading-tight tracking-tight">{sentence.sentence_text}</h1>
        <button
          onClick={() => speak(sentence.sentence_text, sentence.language)}
          className="mt-1 flex h-10 items-center gap-2 rounded-full border border-border bg-card pl-2.5 pr-3.5 text-sm font-medium transition-colors hover:bg-accent"
        >
          <Volume2 className="h-[18px] w-[18px] text-primary" />
          {t.common.listen}
        </button>
      </section>

      {!showBreakdown ? (
        <Button
          variant="outline"
          className="h-13 w-full text-base font-semibold"
          onClick={() => {
            setShowBreakdown(true)
            onViewed(sentence.id)
          }}
        >
          {ui.showBreakdown}
        </Button>
      ) : (
        <section className="space-y-2">
          {/* The translation opens together with the parts: first try to read the sentence alone */}
          <p className="rounded-2xl bg-muted/60 px-4 py-3 text-[17px] leading-snug">{sentence.translation}</p>
          <p className="px-1 pb-0.5 pt-1 text-sm text-muted-foreground">{ui.hint}</p>
          {parts.map(part => (
            <PartCard
              key={part.id}
              part={part}
              isUnderstood={understoodIds.has(part.id)}
              onTap={() => onMarkPart(sentence.id, part.id)}
              onSpeak={() => speak(part.text, sentence.language)}
              listenLabel={t.common.listen}
            />
          ))}
          {understoodCount < parts.length && (
            <button
              onClick={() => onMarkAll(sentence.id)}
              className="mx-auto flex h-11 items-center px-4 text-[15px] font-semibold text-primary"
            >
              {ui.allUnderstood}
            </button>
          )}
        </section>
      )}

      {/* Action bar above the menu */}
      {showBreakdown && (
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 border-t border-border bg-background/95 backdrop-blur">
          <div className="mx-auto max-w-lg space-y-2 px-4 py-3">
            <p className="text-center text-[13px] text-muted-foreground">
              {ui.understoodParts(understoodCount, parts.length)}{isLowLevel && understoodCount < parts.length ? ` · ${ui.lowLevelEncouragement}` : ''}
            </p>
            <Button className="h-14 w-full text-base font-semibold" onClick={onNext}>
              {isLastSentence ? ui.finish : ui.next}
              <ArrowRight className="ml-1 h-5 w-5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────
// PART CARD
// ─────────────────────────────────────────────

function PartCard({
  part,
  isUnderstood,
  onTap,
  onSpeak,
  listenLabel,
}: {
  part: SentencePart
  isUnderstood: boolean
  onTap: () => void
  onSpeak: () => void
  listenLabel: string
}) {
  return (
    <div
      className={cn(
        'flex items-start rounded-2xl border transition-colors duration-200',
        isUnderstood ? 'border-green-600/30 bg-green-600/[0.07]' : 'border-border bg-card'
      )}
    >
      <button
        onClick={onTap}
        aria-pressed={isUnderstood}
        className="flex min-w-0 flex-1 select-none items-start gap-3 py-3.5 pl-3.5 pr-1 text-left"
      >
        <span
          className={cn(
            'mt-0.5 flex h-[26px] w-[26px] flex-shrink-0 items-center justify-center rounded-full border-2 transition-colors',
            isUnderstood ? 'border-green-600 bg-green-600 text-white' : 'border-muted-foreground/35'
          )}
        >
          {isUnderstood && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
        </span>
        <span className="min-w-0 space-y-0.5">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-lg font-bold">{part.text}</span>
            {part.pronunciation && <span className="text-[13px] text-muted-foreground">[{part.pronunciation}]</span>}
          </span>
          <span className="block text-base">{part.translation}</span>
          {part.explanation && <span className="block pt-0.5 text-[13px] leading-relaxed text-muted-foreground">{part.explanation}</span>}
          {part.tip && <span className="block text-[13px] leading-relaxed text-muted-foreground">{part.tip}</span>}
        </span>
      </button>
      <button
        onClick={onSpeak}
        aria-label={`${listenLabel}: ${part.text}`}
        className="m-1.5 flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-primary transition-colors hover:bg-accent"
      >
        <Volume2 className="h-[18px] w-[18px]" />
      </button>
    </div>
  )
}

// ─────────────────────────────────────────────
// GENERATING STATE
// ─────────────────────────────────────────────

function GeneratingState({ level }: { level: Level }) {
  const { t } = useT()
  const ui = t.sentences
  const isLow = ['A1', 'A2'].includes(level)

  return (
    <div className="mx-auto max-w-lg px-4 py-20 flex flex-col items-center gap-4 text-center">
      <p className="font-medium">{ui.generating}</p>
      <AiProgress steps={ui.generatingSteps} hint={ui.generatingHint} />
      {isLow && (
        <p className="text-xs text-muted-foreground max-w-[240px]">
          {ui.generatingLowLevel}
        </p>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────
// SKELETON
// ─────────────────────────────────────────────

function SentencesSkeleton() {
  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-7 w-40 rounded-lg" />
        <Skeleton className="h-5 w-12 rounded" />
      </div>
      <div className="space-y-2">
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} className="h-20 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-12 rounded-2xl" />
    </div>
  )
}

function ErrorState({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  const { t } = useT()
  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center space-y-4">
      <div className="rounded-2xl bg-destructive/10 p-4 border border-destructive/20 text-destructive text-sm text-left whitespace-pre-wrap break-all">
        <p className="font-semibold mb-1">
          ⚠️ {t.common.error}:
        </p>
        {message}
      </div>
      <Button onClick={onRetry} className="w-full h-11 text-sm font-medium">
        {t.common.tryAgain}
      </Button>
    </div>
  )
}
