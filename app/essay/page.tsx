'use client'

import { useState, useEffect, useRef } from 'react'
import { Star } from 'lucide-react'
import { useUser } from '@/hooks/use-user'
import { useT } from '@/hooks/use-t'
import { getTimeZone, plural } from '@/lib/format'
import { cacheGet, cacheKey, cacheSet } from '@/lib/client-cache'
import { cn } from '@/lib/utils'
import { AiProgress } from '@/components/ai-progress'
import { NextTask } from '@/components/next-task'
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

  const fetchTopic = async () => {
    // With a cached topic the page stays on screen and refreshes quietly
    const quiet = !!cacheGet(key)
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

      if (!res.ok) {
        const err = await res.json().catch(() => ({})) as { code?: string }
        const errors = t.practice.errors as Record<string, string>
        throw new Error((err.code && errors[err.code]) || t.practice.errors.generic)
      }
      const data = await res.json() as {
        score: number; feedback: string; word_count: number
        improvements: Improvement[]; alternatives: Alternative[]; fun_fact: string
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
      setSubmitError(err instanceof Error ? err.message : t.practice.errors.generic)
      setPhase('writing')
    }
  }

  const handleWriteAnother = async () => {
    setContent('')
    setFeedbackData(null)
    setIsBonus(true)
    try {
      const res = await fetch(
        `/api/practice/topic?language=${learningLang}&interface_lang=${lang}&tz=${encodeURIComponent(getTimeZone())}`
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

  if (phase === 'done_today') {
    return (
      <div className="mx-auto max-w-lg px-4 py-6 space-y-4">
        <NextTask current="essay" done />
        <Button variant="ghost" className="w-full" onClick={handleWriteAnother}>
          {t.practice.writeAnother}
        </Button>

        {todayEssays.length > 0 && (
          <>
            <p className="pt-2 text-[0.65rem] font-semibold uppercase tracking-widest text-muted-foreground/60">
              {todayEssays.length > 1 ? t.practice.todayReviews : t.practice.todayReview}
            </p>
            {todayEssays.map((essay, i) => (
              <div key={i} className={cn('space-y-4', i > 0 && 'border-t border-border/60 pt-4')}>
                <EssayReview review={essay.review} topic={essay.topic} content={essay.content} bonus={essay.is_bonus} />
              </div>
            ))}
          </>
        )}
      </div>
    )
  }

  if (phase === 'analyzing') {
    return (
      <div className="mx-auto max-w-lg px-4 py-6">
        <div className="rounded-2xl bg-card shadow-sm p-8 flex flex-col items-center gap-4">
          <AiProgress steps={t.practice.analyzingSteps} />
        </div>
      </div>
    )
  }

  if (phase === 'feedback' && feedbackData) {
    return (
      <div className="mx-auto max-w-lg px-4 py-6 space-y-4">

        <EssayReview review={feedbackData} topic={topic} content={content} />

        <NextTask current="essay" done />

        <Button variant="ghost" className="w-full" onClick={handleWriteAnother}>
          {t.practice.writeAnother}
        </Button>

      </div>
    )
  }

  // Writing phase
  return (
    <div className="mx-auto max-w-lg px-4 py-6 space-y-4">

      {/* Topic */}
      <section className="rounded-2xl bg-card shadow-sm p-4 space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-[0.65rem] font-semibold uppercase tracking-widest text-muted-foreground/50">
            {t.practice.topic}
          </p>
          {isBonus && (
            <span className="rounded-md border border-primary/25 bg-primary/10 px-2 py-0.5 text-[0.58rem] font-semibold uppercase tracking-widest text-primary">
              {t.practice.bonus}
            </span>
          )}
        </div>
        <p className="text-lg font-semibold leading-snug">{topic}</p>
      </section>

      {/* Suggested words */}
      {suggestedWords.length > 0 && (
        <section className="rounded-2xl bg-card shadow-sm p-4 space-y-2.5">
          <p className="text-[0.65rem] font-semibold uppercase tracking-widest text-muted-foreground/50">
            {t.practice.suggestedWords}
          </p>
          <div className="flex flex-wrap gap-2">
            {suggestedWords.map(word => (
              <WordChip key={word.text} word={word} />
            ))}
          </div>
        </section>
      )}

      {/* Textarea + submit */}
      <section className="rounded-2xl bg-card shadow-sm p-4 space-y-3">
        <textarea
          ref={textareaRef}
          value={content}
          onChange={e => setContent(e.target.value)}
          placeholder={t.practice.placeholder}
          rows={8}
          className="w-full resize-none rounded-xl border border-border bg-background px-3.5 py-3 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-primary/40 transition-shadow"
        />
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground/60">
            {wordCount > 0
              ? plural(locale, wordCount, t.practice.words)
              : t.practice.minHint}
          </span>
          <button
            onClick={handleSubmit}
            disabled={!content.trim()}
            className={cn(
              'rounded-xl px-5 py-2.5 text-sm font-semibold transition-all active:scale-[0.97]',
              content.trim()
                ? 'bg-primary text-primary-foreground hover:opacity-90 shadow-sm'
                : 'bg-muted text-muted-foreground cursor-not-allowed'
            )}
          >
            {t.practice.submit}
          </button>
        </div>
        {submitError && (
          <p className="text-xs text-destructive">{submitError}</p>
        )}
      </section>

    </div>
  )
}

// ─────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────

// ─────────────────────────────────────────────
// Review of one essay: right after the check, and again later the same day
// ─────────────────────────────────────────────

function EssayReview({ review, topic, content, bonus }: { review: FeedbackData; topic: string; content: string; bonus?: boolean }) {
  const { t, locale } = useT()
  const ui = t.practice
  return (
    <>
      {/* Score card */}
      <section className="rounded-2xl bg-card shadow-sm p-5 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-base font-semibold">{t.practice.greatWork}</p>
          <span className="text-xs text-muted-foreground">
            {plural(locale, review.word_count, t.practice.words)}
          </span>
        </div>
        <ScoreDisplay score={review.score} label={t.practice.score} />
      </section>

      {/* The essay itself */}
      {content && (
        <section className="rounded-2xl bg-card shadow-sm p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[0.65rem] font-semibold uppercase tracking-widest text-muted-foreground/50">
              {ui.yourText}
            </p>
            {bonus && (
              <span className="rounded-md border border-primary/25 bg-primary/10 px-2 py-0.5 text-[0.58rem] font-semibold uppercase tracking-widest text-primary">
                {ui.bonus}
              </span>
            )}
          </div>
          {topic && <p className="text-xs text-muted-foreground">{ui.topic}: {topic}</p>}
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/80">{content}</p>
        </section>
      )}

      {/* AI feedback */}
      <section className="rounded-2xl bg-card shadow-sm p-5 space-y-2">
        <p className="text-[0.65rem] font-semibold uppercase tracking-widest text-muted-foreground/50">
          {t.practice.feedback}
        </p>
        <p className="text-sm leading-relaxed text-foreground/80">{review.feedback}</p>
      </section>

      {/* Improvements */}
      {review.improvements.length > 0 && (
        <section className="rounded-2xl bg-card shadow-sm p-5 space-y-3">
          <p className="text-[0.65rem] font-semibold uppercase tracking-widest text-muted-foreground/50">
            {ui.improvements}
          </p>
          <div className="space-y-3">
            {review.improvements.map((item, i) => (
              <div key={i} className="space-y-1.5">
                <div className="flex items-start gap-2 flex-wrap">
                  <span className="text-[0.65rem] font-semibold uppercase tracking-wide text-muted-foreground/50 mt-0.5 shrink-0">{ui.original}</span>
                  <span className="text-sm line-through text-muted-foreground">{item.original}</span>
                </div>
                <div className="flex items-start gap-2 flex-wrap">
                  <span className="text-[0.65rem] font-semibold uppercase tracking-wide text-green-600 dark:text-green-400 mt-0.5 shrink-0">{ui.better}</span>
                  <span className="text-sm font-medium text-green-700 dark:text-green-300">{item.better}</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{item.why}</p>
                {i < review.improvements.length - 1 && (
                  <div className="border-t border-border/50 pt-2" />
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Alternatives */}
      {review.alternatives.length > 0 && (
        <section className="rounded-2xl bg-card shadow-sm p-5 space-y-3">
          <p className="text-[0.65rem] font-semibold uppercase tracking-widest text-muted-foreground/50">
            {ui.alternatives}
          </p>
          <div className="space-y-3">
            {review.alternatives.map((item, i) => (
              <div key={i} className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  {ui.instead} <span className="font-medium text-foreground/70">«{item.phrase}»</span>:
                </p>
                <div className="flex flex-wrap gap-2">
                  {item.options.map((opt, j) => (
                    <span key={j} className="rounded-lg border border-primary/25 bg-primary/8 px-2.5 py-1 text-xs font-medium text-primary">
                      {opt}
                    </span>
                  ))}
                </div>
                {i < review.alternatives.length - 1 && (
                  <div className="border-t border-border/50 pt-1" />
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Fun fact */}
      {review.fun_fact && (
        <section className="rounded-2xl bg-card shadow-sm p-5 space-y-2">
          <p className="text-[0.65rem] font-semibold uppercase tracking-widest text-muted-foreground/50">
            {ui.funFact}
          </p>
          <p className="text-sm leading-relaxed text-foreground/80">💡 {review.fun_fact}</p>
        </section>
      )}
    </>
  )
}

function ScoreDisplay({ score, label }: { score: number; label: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex items-baseline gap-1">
        <span className="text-4xl font-black text-primary">{score}</span>
        <span className="text-lg font-semibold text-muted-foreground">/10</span>
      </div>
      <div className="flex gap-0.5">
        {Array.from({ length: 10 }, (_, i) => (
          <Star
            key={i}
            className={cn(
              'h-3.5 w-3.5',
              i < score ? 'fill-primary text-primary' : 'fill-muted text-muted'
            )}
          />
        ))}
      </div>
    </div>
  )
}

function WordChip({ word }: { word: SuggestedWord }) {
  return (
    <div className="flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5">
      <span className="text-xs font-semibold text-foreground">{word.text}</span>
      <span className="text-xs text-muted-foreground/70">— {word.translation}</span>
    </div>
  )
}
