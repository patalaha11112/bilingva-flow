'use client'

import { useState, useEffect, useRef } from 'react'
import { Check, ChevronDown, Hourglass, Lightbulb, X } from 'lucide-react'
import { useUser } from '@/hooks/use-user'
import { useT } from '@/hooks/use-t'
import { getTimeZone, plural } from '@/lib/format'
import { cacheGet, cacheKey, cacheSet } from '@/lib/client-cache'
import { cn } from '@/lib/utils'
import { ESSAY_MIN_WORDS } from '@/lib/daily-goals'
import { AiProgress } from '@/components/ai-progress'
import { NextTask } from '@/components/next-task'
import { PageHeader } from '@/components/page-header'
import { getLearningLanguage } from '@/lib/languages'
import { Button } from '@/components/ui/button'

type Phase = 'loading' | 'writing' | 'analyzing' | 'feedback' | 'done_today'

interface SuggestedWord {
  text: string
  translation: string
}

interface Improvement {
  original: string
  better: string
  why: string
}

interface Alternative {
  phrase: string
  options: string[]
}

interface FeedbackData {
  score: number
  feedback: string
  word_count: number
  improvements: Improvement[]
  alternatives: Alternative[]
  fun_fact: string
}

interface TodayEssay {
  topic: string
  content: string
  is_bonus: boolean
  /** Saved, the AI review comes on a later visit */
  pending?: boolean
  review: FeedbackData
}

type TopicData = { topic: string; suggested_words: SuggestedWord[]; essay_done_today: boolean; today_essays?: TodayEssay[] }

export default function EssayPage() {
  const { user, interfaceLang: lang, learningLang, level, isLoading: userLoading, refetch: refetchUser } = useUser()
  const { t, locale } = useT()

  const key = cacheKey(user?.id, 'essay-topic', learningLang, lang)
  const cached = cacheGet<TopicData>(key)
  const [phase, setPhase] = useState<Phase>(cached ? (cached.essay_done_today ? 'done_today' : 'writing') : 'loading')
  const [topic, setTopic] = useState(cached?.topic ?? '')
  const [suggestedWords, setSuggestedWords] = useState<SuggestedWord[]>(cached?.suggested_words ?? [])
  const [content, setContent] = useState('')
  const [isBonus, setIsBonus] = useState(false)
  const [feedbackData, setFeedbackData] = useState<FeedbackData | null>(null)
  const [todayEssays, setTodayEssays] = useState<TodayEssay[]>(cached?.today_essays ?? [])
  const [submitError, setSubmitError] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const wordCount = content.trim() ? content.trim().split(/\s+/).filter(Boolean).length : 0

  useEffect(() => {
    if (userLoading) return
    fetchTopic()
  }, [userLoading, learningLang]) // eslint-disable-line react-hooks/exhaustive-deps

  const fetchTopic = async (loud = false) => {
    // With a cached topic the page stays on screen and refreshes quietly
    const quiet = !loud && !!cacheGet(key)
    if (!quiet) setPhase('loading')
    try {
      const res = await fetch(
        `/api/practice/topic?language=${learningLang}&interface_lang=${lang}&tz=${encodeURIComponent(getTimeZone())}`
      )
      if (!res.ok) throw new Error('Failed')
      const data = await res.json() as TopicData
      cacheSet(key, data)
      setTopic(data.topic)
      setSuggestedWords(data.suggested_words ?? [])
      setTodayEssays(data.today_essays ?? [])
      // A quiet refresh never interrupts an essay being checked or its feedback
      setPhase(p => p === 'loading' || p === 'writing' || p === 'done_today'
        ? (data.essay_done_today ? 'done_today' : 'writing')
        : p)
    } catch {
      if (!quiet) setPhase('writing')
    }
  }

  const handleSubmit = async () => {
    if (!content.trim()) return
    setSubmitError('')
    setPhase('analyzing')

    let sent = false
    try {
      const res = await fetch('/api/practice/essay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content,
          topic,
          language: learningLang,
          level,
          interface_language: lang,
          is_bonus: isBonus,
          tz: getTimeZone(),
        }),
      })

      sent = true
      if (!res.ok) {
        const err = await res.json().catch(() => ({})) as { code?: string }
        const errors = t.practice.errors as Record<string, string>
        throw new Error((err.code && errors[err.code]) || t.practice.errors.generic)
      }
      const data = await res.json() as {
        pending?: boolean
        score: number; feedback: string; word_count: number
        improvements: Improvement[]; alternatives: Alternative[]; fun_fact: string
      }
      if (data.pending) {
        // Saved, but the AI did not answer: the review is retried on the next visit
        const empty: FeedbackData = { score: 0, feedback: '', word_count: data.word_count, improvements: [], alternatives: [], fun_fact: '' }
        const essays = [{ topic, content, is_bonus: isBonus, pending: true, review: empty }, ...todayEssays]
        setTodayEssays(essays)
        setContent('')
        setPhase('done_today')
        refetchUser({ silent: true })
        const c = cacheGet<TopicData>(key)
        if (c) cacheSet(key, { ...c, essay_done_today: true, today_essays: essays })
        return
      }
      const review: FeedbackData = {
        score: data.score,
        feedback: data.feedback,
        word_count: data.word_count,
        improvements: data.improvements ?? [],
        alternatives: data.alternatives ?? [],
        fun_fact: data.fun_fact ?? '',
      }
      setFeedbackData(review)
      setPhase('feedback')
      refetchUser({ silent: true })
      // Back on this page later today: the review is there to look at again
      const essays = [{ topic, content, is_bonus: isBonus, review }, ...todayEssays]
      setTodayEssays(essays)
      const c = cacheGet<TopicData>(key)
      if (c) cacheSet(key, { ...c, essay_done_today: true, today_essays: essays })
    } catch (err) {
      // The connection dropped while the AI was reading (iPhone: "Load failed").
      // The essay is saved before the review, so look before offering to send it again
      if (!sent && await foundSaved(content)) return
      setSubmitError(err instanceof Error && sent ? err.message : t.practice.errors.generic)
      setPhase('writing')
    }
  }

  /** After a dropped request: the essay is already on the server (with its review, or one still to come) */
  const foundSaved = async (text: string): Promise<boolean> => {
    try {
      const res = await fetch(
        `/api/practice/topic?language=${learningLang}&interface_lang=${lang}&tz=${encodeURIComponent(getTimeZone())}`
      )
      if (!res.ok) return false
      const data = await res.json() as TopicData
      const mine = data.today_essays?.find((e) => e.content.trim() === text.trim())
      if (!mine) return false
      cacheSet(key, data)
      setTodayEssays(data.today_essays ?? [])
      setContent('')
      refetchUser({ silent: true })
      if (mine.pending) {
        setPhase('done_today')
      } else {
        setFeedbackData(mine.review)
        setPhase('feedback')
      }
      return true
    } catch {
      return false
    }
  }

  const handleWriteAnother = async () => {
    setContent('')
    setFeedbackData(null)
    setIsBonus(true)
    // A new assignment is written for the learner: this can take a few seconds
    setPhase('loading')
    try {
      const res = await fetch(
        `/api/practice/topic?language=${learningLang}&interface_lang=${lang}&tz=${encodeURIComponent(getTimeZone())}&bonus=1`
      )
      if (res.ok) {
        const data = await res.json() as { topic: string; suggested_words: SuggestedWord[] }
        setTopic(data.topic)
        setSuggestedWords(data.suggested_words ?? [])
      }
    } catch { /* keep current topic */ }
    setPhase('writing')
    setTimeout(() => textareaRef.current?.focus(), 100)
  }

  if (phase === 'loading' || userLoading) {
    return (
      <div className="mx-auto max-w-lg px-4 py-6 space-y-4">
        <div className="h-28 rounded-2xl bg-muted animate-pulse" />
        <div className="h-16 rounded-2xl bg-muted animate-pulse" />
        <div className="h-48 rounded-2xl bg-muted animate-pulse" />
      </div>
    )
  }

  const header = (
    <PageHeader
      title={t.nav.essay}
      subtitle={isBonus || phase === 'done_today'
        ? t.practice.bonusSubtitle
        : <>{getLearningLanguage(learningLang).flag} {level} · {t.practice.dailySubtitle}</>}
    />
  )

  if (phase === 'done_today') {
    return (
      <>
        <PageHeader title={t.nav.essay} subtitle={<>{getLearningLanguage(learningLang).flag} {level} · {t.practice.dailySubtitle}</>} />
        <div className="mx-auto max-w-lg space-y-3 px-4 pt-3 pb-6">
          <NextTask boxed current="essay" done />
          <Button variant="outline" className="h-12 w-full text-base" onClick={handleWriteAnother}>
            {t.practice.writeAnother}
          </Button>

          {todayEssays.length > 0 && (
            <>
              <h2 className="px-1 pt-3 text-[17px] font-semibold">
                {todayEssays.length > 1 ? t.practice.todayReviews : t.practice.todayReview}
              </h2>
              {todayEssays.map((essay, i) => (
                <div key={i} className={cn('space-y-3', i > 0 && 'border-t border-border/60 pt-4')}>
                  {essay.pending
                    ? <PendingReview topic={essay.topic} content={essay.content} onRetry={() => fetchTopic(true)} />
                    : <EssayReview review={essay.review} topic={essay.topic} content={essay.content} bonus={essay.is_bonus} />}
                </div>
              ))}
            </>
          )}
        </div>
      </>
    )
  }

  if (phase === 'analyzing') {
    return (
      <>
        {header}
        <div className="mx-auto max-w-lg px-4 pt-3">
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-card p-8">
            <AiProgress steps={t.practice.analyzingSteps} />
          </div>
        </div>
      </>
    )
  }

  if (phase === 'feedback' && feedbackData) {
    return (
      <>
        <PageHeader title={t.practice.reviewTitle} subtitle={`«${topic}» · ${plural(locale, feedbackData.word_count, t.practice.words)}`} />
        <div className="mx-auto max-w-lg space-y-3 px-4 pt-3 pb-6">
          <EssayReview review={feedbackData} topic={topic} content={content} />
          <NextTask boxed current="essay" done />
          <Button variant="outline" className="h-12 w-full text-base" onClick={handleWriteAnother}>
            {t.practice.writeAnother}
          </Button>
        </div>
      </>
    )
  }

  // Writing phase
  const lower = content.toLowerCase()
  const used = suggestedWords.map(w => {
    const key = w.text.toLowerCase().replace(/[¿?¡!.,]/g, '').trim()
    return !!key && lower.includes(key)
  })
  const usedCount = used.filter(Boolean).length

  return (
    <>
      {header}
      <div className="mx-auto max-w-lg space-y-3 px-4 pt-3 pb-6">

        {/* Topic and its words: the set's, or chosen for the learner in an extra essay */}
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
          <div className="space-y-1.5">
            <p className="text-[13px] font-semibold text-primary">{t.practice.topic}</p>
            <p className="text-xl font-bold leading-snug">{topic}</p>
          </div>
          {suggestedWords.length > 0 && (
            <div className="space-y-2.5 border-t border-border/60 pt-3.5">
              <p className="text-sm font-semibold">
                {isBonus ? t.practice.bonusWords : t.practice.suggestedWords}{' '}
                <span className="font-normal text-muted-foreground">· {t.practice.wordsUsed(usedCount, suggestedWords.length)}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {suggestedWords.map((word, i) => (
                  <WordChip key={word.text} word={word} used={used[i]} />
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Text + check */}
        <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={e => setContent(e.target.value)}
            placeholder={t.practice.placeholder}
            aria-label={t.practice.yourText}
            rows={9}
            lang={getLearningLanguage(learningLang).ttsLocale}
            className="w-full resize-y rounded-xl border border-border bg-background px-3.5 py-3 text-[17px] leading-relaxed text-foreground placeholder:text-muted-foreground/60 transition-shadow focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <div className="flex items-center justify-between text-[13px] text-muted-foreground">
            <span>{plural(locale, wordCount, t.practice.words)}</span>
            <span>{wordCount > 0 && wordCount < ESSAY_MIN_WORDS
              ? plural(locale, ESSAY_MIN_WORDS - wordCount, t.practice.moreWords)
              : t.practice.minHint}</span>
          </div>
          {submitError && <p className="text-sm text-destructive">{submitError}</p>}
          <Button onClick={handleSubmit} disabled={wordCount < ESSAY_MIN_WORDS} className="h-14 w-full text-base font-semibold">
            {t.practice.submit}
          </Button>
        </section>
      </div>
    </>
  )
}

// ─────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────

// ─────────────────────────────────────────────
// Review of one essay: right after the check, and again later the same day
// ─────────────────────────────────────────────

function EssayReview({ review, topic, content, bonus }: { review: FeedbackData; topic: string; content: string; bonus?: boolean }) {
  const { t } = useT()
  const ui = t.practice
  const [showText, setShowText] = useState(false)
  const line = review.score >= 9 ? ui.scoreLine.great : review.score >= 7 ? ui.scoreLine.good : review.score >= 5 ? ui.scoreLine.ok : ui.scoreLine.low

  return (
    <>
      {/* Score and what went well */}
      <section className="space-y-3.5 rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center gap-4">
          <p className="flex items-baseline gap-0.5">
            <span className="text-[44px] font-bold leading-none text-primary">{review.score}</span>
            <span className="text-lg text-muted-foreground">/10</span>
          </p>
          <div className="flex-1 space-y-1.5">
            <p className="text-base font-semibold">{line}</p>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <div className="h-full rounded-full bg-primary" style={{ width: `${review.score * 10}%` }} />
            </div>
          </div>
        </div>
        {review.feedback && (
          <div className="space-y-1 border-t border-border/60 pt-3.5">
            <p className="text-[13px] font-semibold text-green-700 dark:text-green-400">{ui.feedback}</p>
            <p className="text-[15px] leading-relaxed">{review.feedback}</p>
          </div>
        )}
      </section>

      {/* Corrections */}
      {review.improvements.length > 0 && (
        <section className="rounded-2xl border border-border bg-card px-5 pt-4 pb-1">
          <h2 className="text-[17px] font-semibold">
            {ui.improvements} <span className="font-normal text-muted-foreground">· {review.improvements.length}</span>
          </h2>
          {review.improvements.map((item, i) => (
            <div key={i} className="space-y-1.5 border-t border-border/60 py-3 first-of-type:border-t-0">
              <p className="flex items-start gap-2 text-[15px] text-muted-foreground">
                <X className="mt-1 h-3.5 w-3.5 flex-shrink-0 text-red-600 dark:text-red-400" strokeWidth={2.6} />
                <span className="line-through decoration-red-600/70">{item.original}</span>
              </p>
              <p className="flex items-start gap-2 text-base font-semibold">
                <Check className="mt-1 h-3.5 w-3.5 flex-shrink-0 text-green-700 dark:text-green-400" strokeWidth={2.8} />
                <span>{item.better}</span>
              </p>
              <p className="pl-[22px] text-sm leading-relaxed text-foreground/80">{item.why}</p>
            </div>
          ))}
        </section>
      )}

      {/* Other ways to say it */}
      {review.alternatives.length > 0 && (
        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-[17px] font-semibold">{ui.alternatives}</h2>
          {review.alternatives.map((item, i) => (
            <div key={i} className={cn('space-y-2', i > 0 && 'border-t border-border/60 pt-3')}>
              <p className="text-sm text-muted-foreground">
                {ui.instead} <span className="font-semibold text-foreground">{item.phrase}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {item.options.map((opt, j) => (
                  <span key={j} className="rounded-full bg-primary/12 px-3 py-1.5 text-sm font-medium text-primary">{opt}</span>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* The essay itself, folded */}
      {content && (
        <section className="rounded-2xl border border-border bg-card px-5">
          <button
            onClick={() => setShowText(v => !v)}
            aria-expanded={showText}
            className="flex h-12 w-full items-center justify-between text-base font-semibold"
          >
            <span className="flex items-center gap-2">
              {ui.yourText}
              {bonus && <span className="rounded-full bg-primary/12 px-2 py-0.5 text-[11px] font-semibold text-primary">{ui.bonus}</span>}
            </span>
            <ChevronDown className={cn('h-[18px] w-[18px] text-muted-foreground transition-transform', showText && 'rotate-180')} />
          </button>
          {showText && (
            <div className="space-y-1.5 pb-4">
              {topic && <p className="text-[13px] text-muted-foreground">{ui.topic}: {topic}</p>}
              <p className="whitespace-pre-wrap text-base leading-relaxed">{content}</p>
            </div>
          )}
        </section>
      )}

      {/* Fun fact: quiet */}
      {review.fun_fact && (
        <p className="flex gap-2.5 px-1 text-sm leading-relaxed text-foreground/80">
          <Lightbulb className="mt-0.5 h-[18px] w-[18px] flex-shrink-0 text-primary" />
          <span><b className="font-semibold text-foreground">{ui.funFact}.</b> {review.fun_fact}</span>
        </p>
      )}
    </>
  )
}

function PendingReview({ topic, content, onRetry }: { topic: string; content: string; onRetry: () => void }) {
  const { t } = useT()
  const ui = t.practice
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <div className="flex gap-3">
        <Hourglass className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" />
        <div className="space-y-1">
          <p className="text-base font-semibold">{ui.pendingTitle}</p>
          <p className="text-[15px] leading-relaxed text-muted-foreground">{ui.pendingText}</p>
        </div>
      </div>
      <div className="space-y-1.5 border-t border-border/60 pt-3">
        {topic && <p className="text-[13px] text-muted-foreground">{ui.topic}: {topic}</p>}
        <p className="whitespace-pre-wrap text-base leading-relaxed">{content}</p>
      </div>
      <Button variant="outline" className="h-11 w-full" onClick={onRetry}>{ui.pendingRetry}</Button>
    </section>
  )
}

function WordChip({ word, used }: { word: SuggestedWord; used: boolean }) {
  return (
    <span
      className={cn(
        'flex h-[34px] items-center gap-1.5 rounded-full border px-3 text-sm transition-colors',
        used ? 'border-green-600/35 bg-green-600/[0.08]' : 'border-border bg-background'
      )}
    >
      {used && <Check className="h-3.5 w-3.5 text-green-700 dark:text-green-400" strokeWidth={3} />}
      <b className="font-semibold">{word.text}</b>
      <span className="text-muted-foreground">{word.translation}</span>
    </span>
  )
}
