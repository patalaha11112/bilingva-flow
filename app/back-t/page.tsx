'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, ChevronDown, CircleHelp, Loader2, Moon, Pencil, Plus, Volume2 } from 'lucide-react'
import { useUser } from '@/hooks/use-user'
import { useT } from '@/hooks/use-t'
import { cn } from '@/lib/utils'
import { dayHeading, getTimeZone, parseLocalDate } from '@/lib/format'
import { cacheGet, cacheKey, cacheSet } from '@/lib/client-cache'
import { getInterfaceLanguage, getLearningLanguage } from '@/lib/languages'
import { speak } from '@/lib/speech'
import { GlossSentence, TapGlossSentence } from '@/components/gloss-sentence'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { BackTDone, BackTDue, BackTState, BackTToday, ForwardIssue } from '@/types/back-translation'
import { AiStepText } from '@/components/ai-progress'
import { NextTask } from '@/components/next-task'
import { PageHeader } from '@/components/page-header'
import { matchWords, tokenize } from '@/lib/word-diff'

const HOW_SEEN_KEY = 'backt-how-seen'

export default function BackTPage() {
  const router = useRouter()
  const { user, interfaceLang, learningLang, level, isLoading: userLoading, refetch: refetchUser } = useUser()
  const { t } = useT()
  const [howOpen, toggleHow] = useHowItWorks()

  const key = cacheKey(user?.id, 'back-t', learningLang, interfaceLang)
  const [state, setState] = useState<BackTState | null>(() => cacheGet<BackTState>(key) ?? null)
  const [count, setCount] = useState<number | null>(null)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    if (!userLoading && !user) router.push('/login')
  }, [userLoading, user, router])

  const load = useCallback(async () => {
    setLoadError(false)
    const params = new URLSearchParams({
      language: learningLang,
      interface_lang: interfaceLang,
      tz: getTimeZone(),
    })
    if (count) params.set('count', String(count))
    try {
      const res = await fetch(`/api/back-translation?${params}`)
      if (!res.ok) throw new Error(String(res.status))
      setState(await res.json() as BackTState)
    } catch {
      setLoadError(true)
    }
  }, [learningLang, interfaceLang, count])

  useEffect(() => {
    if (!userLoading && user) load()
  }, [userLoading, user, load])

  // Shown at once on the next visit, then refreshed by load()
  useEffect(() => {
    if (state) cacheSet(key, state)
  }, [key, state])

  if (userLoading || (!state && !loadError)) return <BackTSkeleton />

  if (!state) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center space-y-4">
        <p className="text-sm text-muted-foreground">{t.backT.errors.generic}</p>
        <Button onClick={load}>{t.common.tryAgain}</Button>
      </div>
    )
  }

  const onForwardSaved = (sentenceId: string, saved: { id: string; forward_text: string }) => {
    setState(s => s && {
      ...s,
      today: s.today.map(item => item.sentence.id === sentenceId ? { ...item, ...saved } : item),
    })
    refetchUser({ silent: true })
  }

  const onBackDone = (result: BackTDone) => {
    setState(s => s && {
      ...s,
      due: s.due.filter(d => d.id !== result.id),
      done: [result, ...s.done],
    })
    refetchUser({ silent: true })
  }

  const savedToday = state.today.filter(i => i.id).length
  const canAddMore = state.today.length < state.max && !state.noMoreSentences
  const allDone = state.due.length === 0 && state.today.length > 0 && savedToday === state.today.length

  return (
    <>
      <PageHeader
        title={t.backT.title}
        subtitle={<>{getLearningLanguage(learningLang).flag} {level} · {t.backT.subtitle}</>}
        action={
          <button
            onClick={toggleHow}
            aria-expanded={howOpen}
            aria-label={t.backT.howTitle}
            className="flex h-11 w-11 items-center justify-center rounded-xl transition-colors hover:bg-accent"
          >
            <CircleHelp className="h-[22px] w-[22px]" />
          </button>
        }
      />

      <div className="mx-auto max-w-lg space-y-3 px-4 pt-3 pb-6">

        {howOpen && <HowItWorks />}

        <NextTask boxed current="backT" done={allDone} note={state.due.length === 0 ? t.backT.allDone : undefined} />

        {/* Step 2: translate back (the original stays hidden) */}
        {state.due.length > 0 && (
          <section className="space-y-3">
            <SectionTitle hint={t.backT.dueHint}>{t.backT.dueTitle}</SectionTitle>
            {state.due.map(item => (
              <DueCard key={item.id} item={item} onDone={onBackDone} />
            ))}
          </section>
        )}

        {/* Today's results */}
        {state.done.length > 0 && (
          <section className="space-y-3">
            <SectionTitle count={state.done.length}>{t.backT.doneTitle}</SectionTitle>
            {state.done.map((item, i) => <ResultCard key={item.id} item={item} openAtStart={i === 0} />)}
          </section>
        )}

        {/* Step 1: today's new sentences */}
        <section className="space-y-3">
          <SectionTitle>{t.backT.todayTitle}</SectionTitle>
          {state.today.map(item => (
            <TodayCard
              key={item.sentence.id}
              item={item}
              glossLocale={getInterfaceLanguage(interfaceLang).locale}
              onSaved={saved => onForwardSaved(item.sentence.id, saved)}
            />
          ))}

          {state.noMoreSentences && (
            <div className="space-y-3 rounded-2xl border border-dashed border-border p-4 text-center">
              <p className="text-sm text-muted-foreground">{t.backT.noMoreSentences}</p>
              <Button asChild variant="outline">
                <Link href="/sentences">{t.backT.goToSentences}</Link>
              </Button>
            </div>
          )}

          {canAddMore ? (
            <button
              onClick={() => setCount(state.today.length + 1)}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-border text-[15px] font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary"
            >
              <Plus className="h-[18px] w-[18px]" /> {t.backT.addMore}
            </button>
          ) : state.today.length >= state.max && (
            <p className="text-center text-xs text-muted-foreground">{t.backT.maxReached(state.max)}</p>
          )}
        </section>
      </div>
    </>
  )
}

/** "How it works" stays open until the user closes it once */
function useHowItWorks() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    try {
      setOpen(localStorage.getItem(HOW_SEEN_KEY) !== '1')
    } catch { /* storage unavailable: keep closed */ }
  }, [])
  const toggle = () => {
    setOpen(o => {
      try { if (o) localStorage.setItem(HOW_SEEN_KEY, '1') } catch { /* ignore */ }
      return !o
    })
  }
  return [open, toggle] as const
}

// ─────────────────────────────────────────────
// How it works
// ─────────────────────────────────────────────

function HowItWorks() {
  const { t } = useT()
  return (
    <ol className="grid grid-cols-3 gap-2.5 rounded-2xl bg-muted/70 p-4 animate-in fade-in duration-300">
      {t.backT.how.map((step, i) => (
        <li key={i} className="space-y-1">
          <span className="block text-[13px] font-bold text-primary">{i + 1}</span>
          <span className="block text-[13px] leading-snug">{step}</span>
        </li>
      ))}
    </ol>
  )
}

// ─────────────────────────────────────────────
// Step 1 card
// ─────────────────────────────────────────────

function TodayCard({
  item,
  glossLocale,
  onSaved,
}: {
  item: BackTToday
  glossLocale: string
  onSaved: (saved: { id: string; forward_text: string }) => void
}) {
  const { t } = useT()
  const { learningLang, interfaceLang } = useUser()
  const [editing, setEditing] = useState(false)
  const learningLocale = getLearningLanguage(learningLang).ttsLocale

  const sentence = (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <TapGlossSentence
          chunks={item.sentence.chunks}
          lang={learningLocale}
          glossLang={glossLocale}
          onSpeak={(part) => speak(part, learningLang)}
          listenLabel={t.common.listen}
        />
      </div>
      <ListenButton label={t.common.listen} onClick={() => speak(item.sentence.sentence_text, learningLang)} />
    </div>
  )

  // Saved: a compact line until tomorrow; it can still be changed today
  if (item.forward_text && item.id && !editing) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-border bg-card px-4 py-3.5">
        <Moon className="mt-0.5 h-5 w-5 flex-shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="text-[15px] font-semibold leading-snug">{item.sentence.sentence_text}</p>
          <p className="text-sm text-foreground/80">{item.forward_text}</p>
          <p className="text-xs text-muted-foreground">{t.backT.savedTomorrow}</p>
        </div>
        <button
          onClick={() => setEditing(true)}
          aria-label={t.backT.edit}
          title={t.backT.edit}
          className="-mr-1.5 -mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <Pencil className="h-[18px] w-[18px]" />
        </button>
      </div>
    )
  }

  const id = item.id
  const submit = (text: string, force: boolean) => id
    ? fetch(`/api/back-translation/forward/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, tz: getTimeZone(), force }),
      })
    : fetch('/api/back-translation/forward', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sentence_id: item.sentence.id,
          text,
          language: learningLang,
          interface_language: interfaceLang,
          tz: getTimeZone(),
          force,
        }),
      })

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
      {sentence}
      <p className="text-[13px] text-muted-foreground">{t.backT.tapHint}</p>
      <ForwardForm
        initial={item.forward_text ?? ''}
        submit={submit}
        onSaved={(saved) => { setEditing(false); onSaved(saved) }}
        onCancel={id ? () => setEditing(false) : undefined}
      />
    </div>
  )
}

/** The translation into the learner's own language, with the meaning check before it is saved */
function ForwardForm({
  initial,
  submit,
  onSaved,
  onCancel,
}: {
  initial: string
  submit: (text: string, force: boolean) => Promise<Response>
  onSaved: (saved: { id: string; forward_text: string }) => void
  onCancel?: () => void
}) {
  const { t } = useT()
  const [text, setText] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [issue, setIssue] = useState<ForwardIssue | null>(null)
  const input = useRef<HTMLTextAreaElement>(null)

  const save = async (force = false) => {
    if (!text.trim()) return
    setSaving(true)
    setError('')
    try {
      const res = await submit(text, force)
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(errorText(t.backT.errors, data.code))
      if (data.check) {
        setIssue(data.check as ForwardIssue)
        return
      }
      setIssue(null)
      onSaved({ id: data.id, forward_text: data.forward_text })
    } catch (err) {
      setError(err instanceof Error ? err.message : t.backT.errors.generic)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <textarea
        ref={input}
        value={text}
        onChange={e => { setText(e.target.value); setIssue(null) }}
        placeholder={t.backT.forwardPlaceholder}
        aria-label={t.backT.yourTranslation}
        rows={2}
        maxLength={1000}
        className="w-full resize-none rounded-xl border border-border bg-background px-3.5 py-3 text-base leading-relaxed placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/30"
      />
      {error && <p className="text-sm text-destructive">{error}</p>}
      {issue ? (
        <div className="space-y-3 rounded-xl bg-amber-500/12 p-3.5">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
              {issue.fragment ? t.backT.meaningCheck.titleAt(issue.fragment) : t.backT.meaningCheck.title}
            </p>
            <p className="text-sm leading-relaxed text-foreground/85">{issue.note}</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button className="h-11 font-semibold" onClick={() => { setIssue(null); input.current?.focus() }}>
              {t.backT.meaningCheck.fix}
            </Button>
            <Button variant="outline" className="h-11" disabled={saving} onClick={() => save(true)}>
              {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              {t.backT.meaningCheck.keep}
            </Button>
          </div>
        </div>
      ) : (
        <div className={cn('grid gap-2', onCancel && 'grid-cols-[1fr_2fr]')}>
          {onCancel && (
            <Button variant="outline" className="h-12 text-base" disabled={saving} onClick={onCancel}>{t.common.cancel}</Button>
          )}
          <Button onClick={() => save()} disabled={!text.trim() || saving} className="h-12 w-full text-base font-semibold">
            {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
            {saving ? t.backT.meaningCheck.checking : onCancel ? t.backT.saveEdit : t.backT.save}
          </Button>
        </div>
      )}
    </>
  )
}

// ─────────────────────────────────────────────
// Step 2 card
// ─────────────────────────────────────────────

function DueCard({ item, onDone }: { item: BackTDue; onDone: (result: BackTDone) => void }) {
  const { t, locale } = useT()
  const { learningLang, level } = useUser()
  const [text, setText] = useState('')
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState('')

  const check = async () => {
    if (!text.trim()) return
    setChecking(true)
    setError('')
    try {
      const res = await fetch('/api/back-translation/back', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, text, level, tz: getTimeZone() }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(errorText(t.backT.errors, data.code))
      onDone(data as BackTDone)
    } catch (err) {
      setError(err instanceof Error ? err.message : t.backT.errors.generic)
      setChecking(false)
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="space-y-1">
        <Label>{t.backT.fromDate(dayHeading(locale, parseLocalDate(item.forward_date)))}</Label>
        <p className="text-lg font-semibold leading-snug">{item.forward_text}</p>
      </div>

      <textarea
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder={t.backT.backPlaceholder}
        aria-label={t.backT.backPlaceholder}
        lang={getLearningLanguage(learningLang).ttsLocale}
        rows={2}
        maxLength={1000}
        disabled={checking}
        className="w-full resize-none rounded-xl border border-border bg-background px-3.5 py-3 text-base leading-relaxed placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60"
      />
      {error && !checking && <p className="text-sm text-destructive">{error}</p>}
      <Button onClick={check} disabled={!text.trim() || checking} className="h-12 w-full text-base font-semibold">
        {checking && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
        {checking ? <AiStepText steps={t.backT.checkingSteps} /> : t.backT.check}
      </Button>
    </div>
  )
}

// ─────────────────────────────────────────────
// Result card
// ─────────────────────────────────────────────

function ResultCard({ item, openAtStart = false }: { item: BackTDone; openAtStart?: boolean }) {
  const { t, lang } = useT()
  const { learningLang } = useUser()
  const { feedback } = item
  const hasReview = !!feedback.praise || feedback.corrections.length > 0 || feedback.tips.length > 0
  const [open, setOpen] = useState(openAtStart && feedback.corrections.length > 0)
  // "Write it right from memory": the original and the review are hidden meanwhile
  const [practising, setPractising] = useState(false)
  // Written right from memory: the card shows the fixed sentence, not the first attempt's mistakes
  const [fixed, setFixed] = useState(() => fixedIds().includes(item.id))

  // Where the attempt and the original differ: words of the attempt, chunks of the original
  const showDiff = feedback.verdict !== 'exact' && !fixed
  const mine = tokenize(item.back_text)
  const chunkTokens = item.sentence.chunks.map(c => tokenize(c.text))
  const match = matchWords(mine, chunkTokens.flat())
  let k = 0
  const chunkDiffers = chunkTokens.map(tokens => tokens.map(() => !match.b[k++]).some(Boolean))

  const tones = {
    exact: 'bg-green-600/12 text-green-800 dark:text-green-300',
    close: 'bg-primary/12 text-primary',
    different: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  }
  const tone = tones[feedback.verdict]

  return (
    <article className="space-y-3 rounded-2xl border border-border bg-card p-4">
      {practising ? (
        <RewriteFromMemory
          original={item.sentence.sentence_text}
          cue={item.forward_text}
          onEnd={(right) => {
            setPractising(false)
            if (right) {
              rememberFixed(item.id)
              setFixed(true)
              setOpen(false)
            }
          }}
        />
      ) : (
      <>
      <div className="flex items-center justify-between gap-3">
        <span className={cn('flex items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-semibold', fixed ? tones.exact : tone)}>
          {(feedback.verdict === 'exact' || fixed) && <Check className="h-3.5 w-3.5" strokeWidth={2.8} />}
          {fixed ? t.backT.rewrite.fixedBadge : t.backT.verdict[feedback.verdict]}
        </span>
        <span className="text-[15px] font-bold text-primary">{feedback.score}<span className="font-medium text-muted-foreground">/10</span></span>
      </div>

      <div className="space-y-2.5">
        {fixed ? (
          <p className="text-[13px] text-muted-foreground">{t.backT.rewrite.firstTry}: «{item.back_text}»</p>
        ) : (
        <div className="space-y-1">
          <Label>{t.backT.yourVersion}</Label>
          <p className="text-base">
            {showDiff
              ? mine.map((w, i) => (
                  <span key={i}>
                    {i > 0 && ' '}
                    <span className={cn(!match.a[i] && 'rounded bg-red-600/15 px-0.5 -mx-0.5')}>{w.text}</span>
                  </span>
                ))
              : item.back_text}
          </p>
        </div>
        )}
        <div className="space-y-1">
          <Label>{fixed ? t.backT.rewrite.fixedLabel : t.backT.original}</Label>
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <GlossSentence
                chunks={item.sentence.chunks}
                lang={getLearningLanguage(learningLang).ttsLocale}
                glossLang={getInterfaceLanguage(lang).locale}
                highlight={showDiff ? chunkDiffers : undefined}
              />
            </div>
            <ListenButton label={t.common.listen} onClick={() => speak(item.sentence.sentence_text, learningLang)} />
          </div>
        </div>
        {showDiff && chunkDiffers.some(Boolean) && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="h-3 w-3 rounded-sm bg-red-600/15" aria-hidden="true" />
            <span className="h-3 w-3 rounded-sm bg-green-600/15" aria-hidden="true" />
            {t.backT.diffHint}
          </p>
        )}
        <p className="text-[13px] text-muted-foreground">{t.backT.yourTranslation}: «{item.forward_text}»</p>
      </div>

      {hasReview && (
        <>
          <button
            onClick={() => setOpen(o => !o)}
            aria-expanded={open}
            className="flex h-10 items-center gap-1.5 text-sm font-semibold text-primary"
          >
            {open ? t.backT.hideReview : t.backT.review}
            <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
          </button>

          {open && (
            <div className="space-y-3.5 border-t border-border/60 pt-3.5">
              {feedback.praise && <p className="text-[15px] leading-relaxed">{feedback.praise}</p>}

              {feedback.corrections.length > 0 && (
                <div className="space-y-3">
                  <Label>{t.backT.corrections}</Label>
                  {feedback.corrections.map((c, i) => (
                    <div key={i} className="space-y-1">
                      <p className="text-[15px]">
                        <span className="text-muted-foreground line-through decoration-red-600/70">{c.yours}</span>
                        {' → '}
                        <span className="font-semibold">{c.better}</span>
                      </p>
                      <p className="text-sm leading-relaxed text-foreground/80">{c.why}</p>
                    </div>
                  ))}
                </div>
              )}

              {feedback.tips.length > 0 && (
                <div className="space-y-1.5 rounded-xl bg-muted/70 p-3">
                  <p className="text-xs font-semibold text-primary">{t.backT.tips}</p>
                  {feedback.tips.map((tip, i) => (
                    <p key={i} className="text-sm leading-relaxed">{tip}</p>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {feedback.verdict !== 'exact' && !fixed && (
        <Button variant="outline" className="h-11 w-full text-[15px] font-semibold" onClick={() => setPractising(true)}>
          {t.backT.rewrite.start}
        </Button>
      )}
      </>
      )}
    </article>
  )
}

// Sentences written right from memory, kept on this device (newest last)
const FIXED_KEY = 'backt-fixed'
function fixedIds(): string[] {
  try { return JSON.parse(localStorage.getItem(FIXED_KEY) ?? '[]') as string[] } catch { return [] }
}
function rememberFixed(id: string) {
  try { localStorage.setItem(FIXED_KEY, JSON.stringify([...fixedIds().filter(x => x !== id), id].slice(-200))) } catch { /* private mode */ }
}

/** After the review: the learner writes the original from memory (cue: their own translation) until it matches */
function RewriteFromMemory({ original, cue, onEnd }: { original: string; cue: string; onEnd: (right: boolean) => void }) {
  const { t } = useT()
  const { learningLang } = useUser()
  const ui = t.backT.rewrite
  const [text, setText] = useState('')
  const [result, setResult] = useState<null | { right: boolean; marks: boolean[] }>(null)

  const check = () => {
    const mine = tokenize(text)
    const match = matchWords(mine, tokenize(original))
    setResult({ right: match.a.every(Boolean) && match.b.every(Boolean), marks: match.a })
  }

  if (result?.right) {
    return (
      <div className="space-y-3">
        <p className="flex items-center gap-2 text-[15px] font-semibold text-green-700 dark:text-green-400">
          <Check className="h-5 w-5" strokeWidth={2.8} /> {ui.right}
        </p>
        <p className="text-base">{original}</p>
        <Button variant="outline" className="h-11 w-full text-[15px] font-semibold" onClick={() => onEnd(true)}>{ui.back}</Button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label>{ui.title}</Label>
        <p className="text-[15px] leading-snug text-muted-foreground">{ui.hint}</p>
        <p className="text-lg font-semibold leading-snug">{cue}</p>
      </div>
      {result && !result.right ? (
        <>
          <p className="text-base">
            {tokenize(text).map((w, i) => (
              <span key={i}>
                {i > 0 && ' '}
                <span className={cn(!result.marks[i] && 'rounded bg-red-600/15 px-0.5 -mx-0.5')}>{w.text}</span>
              </span>
            ))}
          </p>
          <p className="text-sm text-muted-foreground">{ui.wrong}</p>
          <Button className="h-12 w-full text-base font-semibold" onClick={() => setResult(null)}>{ui.again}</Button>
        </>
      ) : (
        <>
          <textarea
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder={ui.placeholder}
            aria-label={ui.placeholder}
            lang={getLearningLanguage(learningLang).ttsLocale}
            rows={2}
            maxLength={1000}
            autoFocus
            className="w-full resize-none rounded-xl border border-border bg-background px-3.5 py-3 text-base leading-relaxed placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <Button className="h-12 w-full text-base font-semibold" disabled={!text.trim()} onClick={check}>{ui.check}</Button>
        </>
      )}
      <Button variant="ghost" className="h-11 w-full text-[15px]" onClick={() => onEnd(false)}>{ui.peek}</Button>
    </div>
  )
}

// ─────────────────────────────────────────────
// Small pieces
// ─────────────────────────────────────────────

function SectionTitle({ children, count, hint }: { children: React.ReactNode; count?: number; hint?: string }) {
  return (
    <div className="space-y-0.5 px-1 pt-2">
      <h2 className="text-[17px] font-semibold">
        {children}
        {count !== undefined && <span className="font-normal text-muted-foreground"> · {count}</span>}
      </h2>
      {hint && <p className="text-[13px] text-muted-foreground">{hint}</p>}
    </div>
  )
}

function Label({ children }: { children: React.ReactNode }) {
  return <p className="text-xs font-semibold text-muted-foreground">{children}</p>
}

function ListenButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-border bg-card text-primary transition-colors hover:bg-accent"
    >
      <Volume2 className="h-[18px] w-[18px]" />
    </button>
  )
}

function errorText(errors: Record<string, string>, code?: string): string {
  return (code && errors[code]) || errors.generic
}

function BackTSkeleton() {
  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <Skeleton className="h-7 w-32 rounded-lg" />
      <Skeleton className="h-12 rounded-2xl" />
      <Skeleton className="h-40 rounded-2xl" />
      <Skeleton className="h-40 rounded-2xl" />
    </div>
  )
}
