'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, Check, ChevronRight, Sparkles, Target, Volume2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useUser } from '@/hooks/use-user'
import { useT } from '@/hooks/use-t'
import { speak } from '@/lib/speech'
import { LEARNING_LANG_CODES } from '@/lib/languages'
import { Button } from '@/components/ui/button'
import { LevelList } from '@/components/level-list'
import type { LearningLang, Level } from '@/types/database'
import type { PlacementResult, PlacementTest } from '@/types/placement'
import { AiProgress, AiStepText } from '@/components/ai-progress'
import { STEP_TRANSLATE, STEP_UNDERSTAND, VERDICT_SHARE, nextStep, partsShare, type Evidence, type TranslationVerdict } from '@/core/placement-ladder'

type Phase = 'intro' | 'loading' | 'understand' | 'translate' | 'essay' | 'analyzing' | 'result' | 'error'

/** B1- → B1− (a real minus sign) */
const shownLevel = (sublevel: string) => sublevel.replace('-', '−')

type Answer = { id: string; sub: number; understood: number; total: number }
type Translation = { id: string; sub: number; text: string | null; verdict: TranslationVerdict }

export default function LevelTestPage() {
  return (
    <Suspense fallback={null}>
      <LevelTest />
    </Suspense>
  )
}

function LevelTest() {
  const router = useRouter()
  const params = useSearchParams()
  const { user, isLoading, interfaceLang, learningLang, level: currentLevel, activeLanguage, setActiveLanguage, updateLevel, refetch } = useUser()
  const { t } = useT()
  const ui = t.levelTest

  const fromWelcome = params.get('from') === 'welcome'
  const paramLang = params.get('language') as LearningLang | null
  const language: LearningLang = paramLang && LEARNING_LANG_CODES.includes(paramLang) ? paramLang : learningLang

  const [phase, setPhase] = useState<Phase>('intro')
  const [errorText, setErrorText] = useState('')
  const [test, setTest] = useState<PlacementTest | null>(null)

  // Step 1: answers in the order asked; the adaptive test picks the next point
  const [answers, setAnswers] = useState<Answer[]>([])
  const [selected, setSelected] = useState<Set<number>>(new Set())
  // Step 2: the same test continues
  const [translations, setTranslations] = useState<Translation[]>([])
  const [draft, setDraft] = useState('')
  const [checking, setChecking] = useState(false)
  // Step 3
  const [essay, setEssay] = useState('')

  const [result, setResult] = useState<PlacementResult | null>(null)
  const [choosing, setChoosing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [applyFailed, setApplyFailed] = useState(false)

  useEffect(() => {
    if (!isLoading && !user) router.replace('/login')
  }, [isLoading, user, router])

  const exit = () => router.push(fromWelcome ? '/welcome' : '/settings')

  const start = async () => {
    setPhase('loading')
    try {
      const res = await fetch(`/api/placement?language=${language}&interface_lang=${interfaceLang}`)
      if (!res.ok) throw new Error('unavailable')
      const data = await res.json() as PlacementTest
      setTest(data)
      setAnswers([])
      setSelected(new Set())
      setTranslations([])
      setDraft('')
      setPhase('understand')
    } catch {
      setErrorText(ui.errors.unavailable)
      setPhase('error')
    }
  }

  const understandEvidence: Evidence[] = answers.map((a) => ({ point: a.sub, share: partsShare(a.understood, a.total) }))
  const translateEvidence: Evidence[] = translations.map((t) => ({ point: t.sub, share: VERDICT_SHARE[t.verdict] }))
  const evidence = [...understandEvidence, ...translateEvidence]

  /** The next unused sentence of a point */
  const pick = <T,>(lists: T[][], point: number, used: { sub: number }[]) => {
    const list = lists[point] ?? []
    const n = used.filter((a) => a.sub === point).length
    return list.length ? list[n % list.length] : null
  }

  const currentUnderstand = () => {
    if (!test) return null
    const step = nextStep(understandEvidence, answers.length, STEP_UNDERSTAND)
    return step.done ? null : pick(test.understand, step.point, answers)
  }

  const currentTranslate = () => {
    if (!test) return null
    const step = nextStep(evidence, translations.length, STEP_TRANSLATE)
    return step.done ? null : pick(test.translate, step.point, translations)
  }

  const answer = (understood: number) => {
    const item = currentUnderstand()
    if (!item) return
    const next = [...answers, { id: item.id, sub: item.sub, understood, total: item.parts.length }]
    setAnswers(next)
    setSelected(new Set())
    const nextEvidence = next.map((a) => ({ point: a.sub, share: partsShare(a.understood, a.total) }))
    if (nextStep(nextEvidence, next.length, STEP_UNDERSTAND).done) setPhase('translate')
  }

  /** Step 2: text null = "I don't know"; a translation is checked by the AI right away */
  const answerTranslate = async (text: string | null) => {
    const item = currentTranslate()
    if (!item) return
    let verdict: TranslationVerdict = 'none'
    if (text) {
      setChecking(true)
      setErrorText('')
      try {
        const res = await fetch('/api/placement/check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ language, interface_language: interfaceLang, id: item.id, text }),
        })
        if (!res.ok) {
          const err = await res.json().catch(() => ({})) as { code?: string }
          const errors = ui.errors as Record<string, string>
          throw new Error((err.code && errors[err.code]) || ui.errors.generic)
        }
        verdict = ((await res.json()) as { verdict: TranslationVerdict }).verdict
      } catch (err) {
        setErrorText(err instanceof Error ? err.message : ui.errors.generic)
        setChecking(false)
        return
      }
      setChecking(false)
    }
    setErrorText('')
    const next = [...translations, { id: item.id, sub: item.sub, text, verdict }]
    setTranslations(next)
    setDraft('')
    const nextEvidence = [...understandEvidence, ...next.map((t) => ({ point: t.sub, share: VERDICT_SHARE[t.verdict] }))]
    if (nextStep(nextEvidence, next.length, STEP_TRANSLATE).done) setPhase('essay')
  }

  const submit = async (withEssay: boolean) => {
    if (!test) return
    setPhase('analyzing')
    try {
      const res = await fetch('/api/placement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          interface_language: interfaceLang,
          answers: answers.map(({ id, understood, total }) => ({ id, understood, total })),
          translations: translations.map(({ id, text, verdict }) => ({ id, text, verdict })),
          essay: withEssay ? essay.trim() || null : null,
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({})) as { code?: string }
        const errors = ui.errors as Record<string, string>
        throw new Error((err.code && errors[err.code]) || ui.errors.generic)
      }
      setResult(await res.json() as PlacementResult)
      setPhase('result')
      // The test may have filled in "about me"
      refetch({ silent: true })
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : ui.errors.generic)
      setPhase('essay')
    }
  }

  const applyLevel = async (level: Level) => {
    setSaving(true)
    setApplyFailed(false)
    if (activeLanguage?.learning_language !== language && !(await setActiveLanguage(language))) {
      setSaving(false)
      setApplyFailed(true)
      return
    }
    await updateLevel(language, level)
    router.replace(fromWelcome ? '/' : '/settings')
  }

  if (isLoading || !user) return null

  // ── Intro ──────────────────────────────────
  if (phase === 'intro' || phase === 'error') {
    return (
      <Screen onBack={exit} backLabel={ui.exit}>
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">{ui.introTitle}</h1>
        </div>
        <ol className="space-y-3">
          {ui.intro.map((line, i) => (
            <li key={i} className="flex gap-3 rounded-2xl bg-card p-4 shadow-sm">
              <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{i + 1}</span>
              <span className="text-sm leading-relaxed">{line}</span>
            </li>
          ))}
        </ol>
        <p className="text-sm leading-relaxed text-muted-foreground">{ui.introNote}</p>
        {phase === 'error' && <p className="text-sm text-destructive">{errorText}</p>}
        <Button className="h-12 w-full text-base" onClick={start}>
          {phase === 'error' ? t.common.tryAgain : ui.start}
          <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      </Screen>
    )
  }

  if (phase === 'loading' || phase === 'analyzing') {
    return (
      <div className="mx-auto max-w-lg px-4 py-24">
        <AiProgress
          key={phase}
          steps={phase === 'loading' ? ui.preparingSteps : ui.analyzingSteps}
          hint={phase === 'loading' ? ui.preparingHint : ui.analyzingHint}
        />
      </div>
    )
  }

  if (!test) return null

  // ── Step 1: understanding ─────────────────
  if (phase === 'understand') {
    const item = currentUnderstand()
    if (!item) return null
    const allSelected = selected.size === item.parts.length
    return (
      <Screen onBack={exit} backLabel={ui.exit} step={1} progress={Math.min(answers.length / STEP_UNDERSTAND.max, 0.95)}>
        <StepTitle step={ui.step(1)} title={ui.understandTitle} hint={ui.understandHint} />
        <div key={item.id} className="space-y-4 rounded-2xl bg-card p-5 shadow-sm animate-in fade-in duration-300">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xl font-semibold leading-snug tracking-tight">{item.sentence_text}</p>
            <button
              onClick={() => speak(item.sentence_text, language)}
              aria-label={t.common.listen}
              className="mt-1 text-muted-foreground transition-colors hover:text-primary"
            >
              <Volume2 className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {item.parts.map((part, i) => {
              const on = selected.has(i)
              return (
                <button
                  key={i}
                  onClick={() => setSelected((s) => {
                    const next = new Set(s)
                    if (next.has(i)) next.delete(i)
                    else next.add(i)
                    return next
                  })}
                  className={cn(
                    'flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition-all active:scale-[0.97]',
                    on ? 'border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-400' : 'border-border bg-background'
                  )}
                >
                  {on && <Check className="h-3.5 w-3.5" />}
                  {part}
                </button>
              )
            })}
          </div>
          <div className="flex">
            <button
              onClick={() => setSelected(allSelected ? new Set() : new Set(item.parts.map((_, i) => i)))}
              className="ml-auto flex items-center gap-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <span className={cn(
                'flex h-4 w-4 items-center justify-center rounded border transition-colors',
                allSelected ? 'border-green-500 bg-green-500 text-white' : 'border-muted-foreground/40'
              )}>
                {allSelected && <Check className="h-3 w-3" />}
              </span>
              {ui.selectAll}
            </button>
          </div>
        </div>
        <Button className="h-12 w-full text-base" onClick={() => answer(selected.size)}>
          {ui.next} <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      </Screen>
    )
  }

  // ── Step 2: translation ───────────────────
  if (phase === 'translate') {
    const item = currentTranslate()
    if (!item) return null
    return (
      <Screen onBack={exit} backLabel={ui.exit} step={2} progress={Math.min(translations.length / STEP_TRANSLATE.max, 0.95)}>
        <StepTitle step={ui.step(2)} title={ui.translateTitle} hint={ui.translateHint} />
        <div key={item.id} className="space-y-3 rounded-2xl bg-card p-5 shadow-sm animate-in fade-in duration-300">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xl font-semibold leading-snug tracking-tight">{item.sentence_text}</p>
            <button
              onClick={() => speak(item.sentence_text, language)}
              aria-label={t.common.listen}
              className="mt-1 text-muted-foreground transition-colors hover:text-primary"
            >
              <Volume2 className="h-4 w-4" />
            </button>
          </div>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={ui.translatePlaceholder}
            rows={3}
            maxLength={1000}
            autoFocus
            disabled={checking}
            className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary disabled:opacity-60"
          />
        </div>
        {errorText && <p className="text-sm text-destructive">{errorText}</p>}
        <Button className="h-12 w-full text-base" disabled={!draft.trim() || checking} onClick={() => answerTranslate(draft.trim())}>
          {checking ? <AiStepText steps={ui.checkingSteps} /> : <>{ui.next} <ChevronRight className="ml-1 h-4 w-4" /></>}
        </Button>
        <Button variant="ghost" className="w-full" disabled={checking} onClick={() => answerTranslate(null)}>
          {ui.dontKnow}
        </Button>
      </Screen>
    )
  }

  // ── Step 3: about yourself ────────────────
  if (phase === 'essay') {
    const words = essay.trim() ? essay.trim().split(/\s+/).length : 0
    return (
      <Screen onBack={exit} backLabel={ui.exit} step={3}>
        <StepTitle step={ui.step(3)} title={ui.essayTitle} hint={ui.essayHint} />
        <ul className="flex flex-wrap gap-1.5">
          {ui.essayQuestions.map((q, i) => (
            <li key={i} className="rounded-lg bg-muted px-2.5 py-1 text-xs text-muted-foreground">{q}</li>
          ))}
        </ul>
        <div className="space-y-1.5">
          <textarea
            value={essay}
            onChange={(e) => setEssay(e.target.value)}
            placeholder={ui.essayPlaceholder}
            rows={8}
            maxLength={5000}
            className="w-full resize-none rounded-2xl border border-border bg-card px-4 py-3 text-sm leading-relaxed shadow-sm outline-none focus:border-primary"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{ui.essayGoal}</span>
            <span className="tabular-nums">{ui.words(words)}</span>
          </div>
        </div>
        {errorText && <p className="text-sm text-destructive">{errorText}</p>}
        <Button className="h-12 w-full text-base" disabled={words === 0} onClick={() => { setErrorText(''); submit(true) }}>
          {ui.finish} <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
        <Button variant="ghost" className="w-full" onClick={() => { setErrorText(''); submit(false) }}>
          {ui.cantWrite}
        </Button>
      </Screen>
    )
  }

  // ── Result ────────────────────────────────
  if (!result) return null
  const sameLevel = !fromWelcome && result.level === currentLevel && activeLanguage?.learning_language === language

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-8">
      <section className="space-y-3 rounded-2xl bg-card p-5 text-center shadow-sm">
        <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">{ui.resultTitle}</p>
        <p className="text-5xl font-black tracking-tight text-primary">{shownLevel(result.sublevel ?? result.level)}</p>
        <p className="text-sm font-medium">{t.levels[result.level]}</p>
        {result.sublevel && result.sublevel !== result.level && (
          <p className="text-xs text-muted-foreground">{ui.materialFor(result.level)}</p>
        )}
        {result.steps?.translate && (
          <p className="text-xs text-muted-foreground">{ui.stepsLine(shownLevel(result.steps.understand), shownLevel(result.steps.translate))}</p>
        )}
        <p className="text-sm leading-relaxed text-foreground/80">{result.comment}</p>
        {result.confidence === 'low' && <p className="text-xs text-muted-foreground">{ui.lowConfidence}</p>}
      </section>

      {result.strengths.length > 0 && (
        <section className="space-y-3 rounded-2xl bg-card p-4 shadow-sm">
          <Label>{ui.strengths}</Label>
          {result.strengths.map((s, i) => (
            <div key={i} className="space-y-0.5">
              <p className="text-sm font-medium">✨ {s.title}</p>
              <p className="text-xs italic text-muted-foreground">{s.example}</p>
            </div>
          ))}
        </section>
      )}

      {result.focus_areas.length > 0 && (
        <section className="space-y-3 rounded-2xl border border-primary/20 bg-card p-4 shadow-sm">
          <Label>{ui.focus}</Label>
          {result.focus_areas.map((f, i) => (
            <div key={i} className="space-y-0.5">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-primary">
                <Target className="h-3.5 w-3.5" /> {f.title}
              </p>
              <p className="text-sm leading-relaxed text-foreground/80">{f.why}</p>
              <p className="text-xs italic text-muted-foreground">{f.example}</p>
            </div>
          ))}
          <p className="text-xs text-muted-foreground">{ui.focusHint}</p>
        </section>
      )}

      {result.about_me && (
        <section className="space-y-2 rounded-2xl bg-card p-4 shadow-sm">
          <Label>{ui.aboutMe}</Label>
          <p className="text-sm leading-relaxed text-foreground/80">{result.about_me}</p>
          <p className="text-xs text-muted-foreground">{ui.aboutMeHint}</p>
        </section>
      )}

      {applyFailed && <p className="text-center text-sm text-destructive">{t.common.saveFailed}</p>}

      {choosing ? (
        <LevelList onChoose={applyLevel} disabled={saving} current={result.level} />
      ) : sameLevel ? (
        <Button className="h-12 w-full text-base" onClick={() => router.replace('/settings')}>
          {ui.done}
        </Button>
      ) : (
        <div className="space-y-2">
          <Button className="h-12 w-full text-base" disabled={saving} onClick={() => applyLevel(result.level)}>
            <Sparkles className="mr-1.5 h-4 w-4" /> {ui.startWith(result.level)}
          </Button>
          <Button variant="outline" className="w-full" disabled={saving} onClick={() => setChoosing(true)}>
            {ui.chooseOther}
          </Button>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────
// Layout pieces
// ─────────────────────────────────────────────

function Screen({ onBack, backLabel, step, progress, children }: {
  onBack: () => void
  backLabel: string
  step?: number
  /** Progress inside the step, 0–1 */
  progress?: number
  children: React.ReactNode
}) {
  return (
    <div className="mx-auto max-w-lg space-y-5 px-4 py-6">
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          aria-label={backLabel}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        {step && (
          <div className="flex flex-1 gap-1.5">
            {[1, 2, 3].map((s) => (
              <span key={s} className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                <span
                  className="block h-full rounded-full bg-primary transition-all duration-500"
                  style={{ width: s < step ? '100%' : s === step ? `${Math.max(progress ?? 1, 0.1) * 100}%` : '0%' }}
                />
              </span>
            ))}
          </div>
        )}
      </div>
      {children}
    </div>
  )
}

function StepTitle({ step, title, hint }: { step: string; title: string; hint: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">{step}</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{hint}</p>
    </div>
  )
}

function Label({ children }: { children: React.ReactNode }) {
  return <p className="text-[0.65rem] font-semibold uppercase tracking-widest text-muted-foreground/60">{children}</p>
}
