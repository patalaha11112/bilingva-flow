'use client'

import { createContext, useContext, useState } from 'react'
import { ArrowRight, Check, ShieldCheck, Volume2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { speak } from '@/lib/speech'
import { Button } from '@/components/ui/button'
import { AiProgress, AiStepText } from '@/components/ai-progress'
import { POINTS, STEP_TRANSLATE, STEP_UNDERSTAND, VERDICT_SHARE, nextStep, partsShare, type Evidence, type TranslationVerdict } from '@/core/placement-ladder'
import { LEVELS } from '@/core/constants'
import { splitExample } from '@/lib/focus'
import type { Messages } from '@/locales'
import type { LearningLang } from '@/types/database'
import type { PlacementResult, PlacementTest } from '@/types/placement'
import { GoalIdeas } from '@/components/learning-goal'
import { PersonaFields, personaFrom, type Persona } from '@/components/persona-fields'

// ============================================
// The level test itself: understand → translate → write → result. Shared by
// the app (signed-in learner) and the public site (open test): the caller
// passes the texts and how to load, check and grade.
// ============================================

type Phase = 'intro' | 'loading' | 'understand' | 'translate' | 'essay' | 'analyzing' | 'result' | 'error'

/** B1- → B1− (a real minus sign) */
export const shownLevel = (sublevel: string) => sublevel.replace('-', '−')

type Answer = { id: string; sub: number; understood: number; total: number }
type Translation = { id: string; sub: number; text: string | null; verdict: TranslationVerdict }

export type GradeBody = {
  answers: { id: string; understood: number; total: number }[]
  translations: { id: string; text: string | null; verdict: TranslationVerdict }[]
  essay: string | null
}

/** A failed request: its error code (e.g. limit_reached), shown with the matching text */
export class TestApiError extends Error {}

/** Reads an error response into a TestApiError carrying its code */
export async function testApiError(res: Response): Promise<TestApiError> {
  const err = await res.json().catch(() => ({})) as { code?: string }
  return new TestApiError(err.code ?? 'generic')
}

/**
 * 'app': a focused full-screen step with the actions fixed at the bottom (phone style).
 * 'page': part of a web page, the actions right under the task.
 */
type Layout = 'app' | 'page'
const LayoutContext = createContext<Layout>('app')

type RunnerProps = {
  t: Messages
  language: LearningLang
  /** Loads the test after the intro screen (the app) */
  load?: () => Promise<PlacementTest>
  /** A test already loaded: starts at step 1 without the intro (the site) */
  initialTest?: PlacementTest
  check: (id: string, text: string) => Promise<TranslationVerdict>
  grade: (body: GradeBody) => Promise<PlacementResult>
  onExit: () => void
  onGraded?: (result: PlacementResult) => void
  showAboutMe?: boolean
  /** "My goal" asked next to the essay (the app only): its saved text and how to save it */
  goal?: { initial: string; save: (text: string) => void }
  /** Gender and birth year/month asked next to the essay (the app only) */
  persona?: { initial: Persona; save: (value: Persona) => void }
  /** What to offer under the result */
  actions: (result: PlacementResult) => React.ReactNode
  layout?: Layout
}

export function LevelTestRunner({ layout = 'app', ...props }: RunnerProps) {
  return (
    <LayoutContext.Provider value={layout}>
      <Runner {...props} />
    </LayoutContext.Provider>
  )
}

function Runner({ t, language, load, initialTest, check, grade, onExit, onGraded, showAboutMe = true, goal, persona, actions }: Omit<RunnerProps, 'layout'>) {
  const ui = t.levelTest
  const [phase, setPhase] = useState<Phase>(initialTest ? 'understand' : 'intro')
  const [errorText, setErrorText] = useState('')
  const [test, setTest] = useState<PlacementTest | null>(initialTest ?? null)

  // Step 1: answers in the order asked; the adaptive test picks the next point
  const [answers, setAnswers] = useState<Answer[]>([])
  const [selected, setSelected] = useState<Set<number>>(new Set())
  // Step 2: the same test continues
  const [translations, setTranslations] = useState<Translation[]>([])
  const [draft, setDraft] = useState('')
  const [checking, setChecking] = useState(false)
  // Step 3
  const [essay, setEssay] = useState('')
  const [goalText, setGoalText] = useState(goal?.initial ?? '')
  const [personaValue, setPersonaValue] = useState<Persona>(persona?.initial ?? personaFrom(null))
  const [result, setResult] = useState<PlacementResult | null>(null)

  const exit = onExit
  const errorMessage = (err: unknown) => {
    const errors = ui.errors as Record<string, string>
    return (err instanceof TestApiError && errors[err.message]) || ui.errors.generic
  }

  const start = async () => {
    if (!load) return
    setPhase('loading')
    try {
      setTest(await load())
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
        verdict = await check(item.id, text)
      } catch (err) {
        setErrorText(errorMessage(err))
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
    if (goal && goalText.trim() !== goal.initial.trim()) goal.save(goalText.trim())
    persona?.save(personaValue)
    setPhase('analyzing')
    try {
      const graded = await grade({
        answers: answers.map(({ id, understood, total }) => ({ id, understood, total })),
        translations: translations.map(({ id, text, verdict }) => ({ id, text, verdict })),
        essay: withEssay ? essay.trim() || null : null,
      })
      setResult(graded)
      setPhase('result')
      onGraded?.(graded)
    } catch (err) {
      setErrorText(errorMessage(err))
      setPhase('essay')
    }
  }

  // ── Intro ──────────────────────────────────
  if (phase === 'intro' || phase === 'error') {
    return (
      <Screen
        onBack={exit}
        backLabel={ui.exit}
        footer={
          <Button className="h-14 w-full text-base font-semibold" onClick={start}>
            {phase === 'error' ? t.common.tryAgain : ui.start} <ArrowRight className="ml-1 h-5 w-5" />
          </Button>
        }
      >
        <div className="space-y-2.5">
          <span className="inline-block rounded-full bg-primary/12 px-3 py-1 text-[13px] font-semibold text-primary">{ui.introBadge}</span>
          <h1 className="text-[30px] font-bold leading-tight tracking-tight">{ui.introTitle}</h1>
          <p className="text-base leading-relaxed text-foreground/80">{ui.introLead}</p>
        </div>
        <ol className="rounded-2xl border border-border bg-card">
          {ui.introSteps.map((step, i) => (
            <li key={i} className="flex gap-3.5 border-t border-border/60 px-4 py-4 first:border-t-0">
              <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-primary/12 text-[15px] font-bold text-primary">{i + 1}</span>
              <span className="space-y-0.5">
                <span className="block text-base font-semibold">{step.title}</span>
                <span className="block text-sm leading-snug text-muted-foreground">{step.text}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="flex gap-2.5 text-sm leading-relaxed text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-[18px] w-[18px] flex-shrink-0 text-primary" />
          {ui.introNote}
        </p>
        {phase === 'error' && <p className="text-sm text-destructive">{errorText}</p>}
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
      <Screen
        onBack={exit}
        backLabel={ui.exit}
        step={1}
        progress={Math.min(answers.length / STEP_UNDERSTAND.max, 0.95)}
        footer={
          <Button className="h-14 w-full text-base font-semibold" onClick={() => answer(selected.size)}>
            {ui.next} <ArrowRight className="ml-1 h-5 w-5" />
          </Button>
        }
      >
        <StepTitle step={`${ui.step(1)} · ${ui.understandTitle}`} title={ui.understandQuestion} hint={ui.understandHint} />
        <section key={item.id} className="space-y-4 rounded-2xl border border-border bg-card p-5 animate-in fade-in duration-300">
          <SentenceLine text={item.sentence_text} onListen={() => speak(item.sentence_text, language)} listenLabel={t.common.listen} />
          <div className="space-y-2">
            {item.parts.map((part, i) => {
              const on = selected.has(i)
              return (
                <button
                  key={i}
                  aria-pressed={on}
                  onClick={() => setSelected((s) => {
                    const next = new Set(s)
                    if (next.has(i)) next.delete(i)
                    else next.add(i)
                    return next
                  })}
                  className={cn(
                    'flex min-h-[52px] w-full items-center gap-3 rounded-[14px] border-[1.5px] px-4 py-2.5 text-left text-[17px] font-medium transition-colors',
                    on ? 'border-green-600/45 bg-green-600/[0.08] text-green-900 dark:text-green-200' : 'border-border bg-background'
                  )}
                >
                  <span className={cn(
                    'flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                    on ? 'border-green-600 bg-green-600 text-white' : 'border-muted-foreground/35'
                  )}>
                    {on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                  </span>
                  {part}
                </button>
              )
            })}
          </div>
          <div className="flex items-center justify-between">
            <button
              onClick={() => setSelected(allSelected ? new Set() : new Set(item.parts.map((_, i) => i)))}
              className="h-10 text-[15px] font-semibold text-primary"
            >
              {allSelected ? ui.clearAll : ui.selectAll}
            </button>
            <span className="text-sm text-muted-foreground">{ui.understoodCount(selected.size, item.parts.length)}</span>
          </div>
        </section>
      </Screen>
    )
  }

  // ── Step 2: translation ───────────────────
  if (phase === 'translate') {
    const item = currentTranslate()
    if (!item) return null
    return (
      <Screen
        onBack={exit}
        backLabel={ui.exit}
        step={2}
        progress={Math.min(translations.length / STEP_TRANSLATE.max, 0.95)}
        footer={
          <div className="grid grid-cols-[1fr_2fr] gap-2.5">
            <Button variant="outline" className="h-14 text-base font-semibold" disabled={checking} onClick={() => answerTranslate(null)}>
              {ui.dontKnow}
            </Button>
            <Button className="h-14 text-base font-semibold" disabled={!draft.trim() || checking} onClick={() => answerTranslate(draft.trim())}>
              {checking ? <AiStepText steps={ui.checkingSteps} /> : <>{ui.next} <ArrowRight className="ml-1 h-5 w-5" /></>}
            </Button>
          </div>
        }
      >
        <StepTitle step={`${ui.step(2)} · ${ui.translateTitle}`} title={ui.translateQuestion} hint={ui.translateHint} />
        <section key={item.id} className="space-y-4 rounded-2xl border border-border bg-card p-5 animate-in fade-in duration-300">
          <SentenceLine text={item.sentence_text} onListen={() => speak(item.sentence_text, language)} listenLabel={t.common.listen} />
          <label className="block space-y-2">
            <span className="block text-sm font-semibold text-foreground/80">{ui.translateLabel}</span>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={ui.translatePlaceholder}
              rows={3}
              maxLength={1000}
              autoFocus
              disabled={checking}
              className="w-full resize-none rounded-[14px] border-[1.5px] border-border bg-background px-3.5 py-3 text-[17px] leading-relaxed outline-none focus:border-primary disabled:opacity-60"
            />
          </label>
        </section>
        {errorText && <p className="text-sm text-destructive">{errorText}</p>}
      </Screen>
    )
  }

  // ── Step 3: about yourself ────────────────
  if (phase === 'essay') {
    const words = essay.trim() ? essay.trim().split(/\s+/).length : 0
    return (
      <Screen
        onBack={exit}
        backLabel={ui.exit}
        step={3}
        footer={
          <div className="grid grid-cols-[1fr_2fr] gap-2.5">
            <Button variant="outline" className="h-14 text-base font-semibold" onClick={() => { setErrorText(''); submit(false) }}>
              {ui.cantWrite}
            </Button>
            <Button className="h-14 text-base font-semibold" disabled={words === 0} onClick={() => { setErrorText(''); submit(true) }}>
              {ui.finish}
            </Button>
          </div>
        }
      >
        <StepTitle step={`${ui.step(3)} · ${ui.essayTitle}`} title={ui.essayQuestion} hint={ui.essayHint} />
        <section className="space-y-2 rounded-2xl bg-muted/70 px-4 py-3.5">
          <p className="text-[13px] font-semibold text-foreground/80">{ui.essayIdeas}</p>
          <ul className="grid list-disc grid-cols-2 gap-x-5 gap-y-1 pl-4 text-sm leading-snug text-foreground/80">
            {ui.essayQuestions.map((q, i) => <li key={i}>{q}</li>)}
          </ul>
        </section>
        <label className="block space-y-2">
          <span className="block text-sm font-semibold text-foreground/80">{ui.essayLabel}</span>
          <textarea
            value={essay}
            onChange={(e) => setEssay(e.target.value)}
            placeholder={ui.essayPlaceholder}
            rows={7}
            maxLength={5000}
            className="w-full resize-none rounded-[14px] border-[1.5px] border-border bg-card px-3.5 py-3 text-[17px] leading-relaxed outline-none focus:border-primary"
          />
        </label>
        <div className="flex justify-between text-[13px] text-muted-foreground">
          <span>{ui.essayGoal}</span>
          <span className="tabular-nums">{ui.words(words)}</span>
        </div>
        {persona && (
          <section className="space-y-3 border-t border-border pt-5">
            <div className="space-y-1">
              <p className="text-base font-semibold">{t.settings.persona.askTitle}</p>
              <p className="text-sm leading-snug text-muted-foreground">{t.settings.persona.askHint}</p>
            </div>
            <PersonaFields value={personaValue} onChange={(update) => setPersonaValue((v) => ({ ...v, ...update }))} />
          </section>
        )}
        {goal && (
          <section className="space-y-3 border-t border-border pt-5">
            <div className="space-y-1">
              <p className="text-base font-semibold">{t.goal.testTitle}</p>
              <p className="text-sm leading-snug text-muted-foreground">{t.goal.testHint}</p>
            </div>
            <GoalIdeas t={t} value={goalText} onChange={setGoalText} />
            <textarea
              value={goalText}
              onChange={(e) => setGoalText(e.target.value)}
              placeholder={t.goal.placeholder}
              rows={3}
              maxLength={1000}
              aria-label={t.goal.title}
              className="w-full resize-none rounded-[14px] border-[1.5px] border-border bg-card px-3.5 py-3 text-base leading-relaxed outline-none focus:border-primary"
            />
          </section>
        )}
        {errorText && <p className="text-sm text-destructive">{errorText}</p>}
      </Screen>
    )
  }

  // ── Result ────────────────────────────────
  if (!result) return null
  const sub = result.sublevel ?? result.level
  const point = Math.max(0, POINTS.indexOf(sub as (typeof POINTS)[number]))
  const nextLevel = LEVELS[LEVELS.indexOf(result.level) + 1]
  const levelLine = sub.endsWith('+') && nextLevel
    ? ui.levelPlus(t.levels[result.level], nextLevel)
    : sub.endsWith('-') ? ui.levelMinus(t.levels[result.level]) : t.levels[result.level]

  return (
    <Screen onBack={exit} backLabel={ui.exit}>
      <section className="space-y-5 rounded-3xl border border-border bg-card px-5 pt-6 pb-5">
        <div className="space-y-1 text-center">
          <p className="text-sm font-semibold text-muted-foreground">{ui.resultTitle}</p>
          <p className="text-[64px] font-bold leading-none tracking-tight text-primary">{shownLevel(sub)}</p>
          <p className="text-[17px] font-semibold">{levelLine}</p>
          {sub !== result.level && <p className="text-sm text-muted-foreground">{ui.materialFor(result.level)}</p>}
        </div>

        {/* Where it sits on the whole scale */}
        <div role="img" aria-label={ui.scaleLabel(shownLevel(sub))} className="space-y-2">
          <div className="relative h-2.5 rounded-full bg-muted">
            <span className="absolute inset-y-0 left-0 rounded-full bg-primary/60" style={{ width: `${((point + 0.5) / POINTS.length) * 100}%` }} />
            <span
              className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-card bg-primary shadow"
              style={{ left: `${((point + 0.5) / POINTS.length) * 100}%` }}
            />
          </div>
          <div className="grid grid-cols-6 text-center text-xs text-muted-foreground">
            {LEVELS.map((l) => (
              <span key={l} className={cn(l === result.level && 'font-bold text-primary')}>{l}</span>
            ))}
          </div>
        </div>

        {result.steps?.translate && (
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-muted/70 px-3 py-2.5">
              <p className="text-xs text-muted-foreground">{ui.understandTitle}</p>
              <p className="text-[17px] font-bold">{shownLevel(result.steps.understand)}</p>
            </div>
            <div className="rounded-xl bg-muted/70 px-3 py-2.5">
              <p className="text-xs text-muted-foreground">{ui.translateTitle}</p>
              <p className="text-[17px] font-bold">{shownLevel(result.steps.translate)}</p>
            </div>
          </div>
        )}

        <p className="text-[15px] leading-relaxed">{result.comment}</p>
        {result.confidence === 'low' && <p className="text-[13px] text-muted-foreground">{ui.lowConfidence}</p>}
      </section>

      {result.strengths.length > 0 && (
        <section className="space-y-2.5 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-[17px] font-semibold">{ui.strengths}</h2>
          {result.strengths.map((s, i) => (
            <div key={i} className="flex items-start gap-2.5">
              <Check className="mt-1 h-4 w-4 flex-shrink-0 text-green-700 dark:text-green-400" strokeWidth={2.8} />
              <span className="space-y-0.5">
                <span className="block text-[15px] font-medium">{s.title}</span>
                <span className="block text-sm italic text-muted-foreground">{s.example}</span>
              </span>
            </div>
          ))}
        </section>
      )}

      {result.focus_areas.length > 0 && (
        <section className="rounded-2xl border border-border bg-card px-5 pt-5 pb-2">
          <h2 className="text-[17px] font-semibold">{ui.focus}</h2>
          <p className="mb-1.5 text-[13px] text-muted-foreground">{ui.focusHint}</p>
          {result.focus_areas.map((f, i) => {
            const { wrong, right } = splitExample(f)
            return (
              <div key={i} className="space-y-1.5 border-t border-border/60 py-3">
                <p className="text-[15px] font-semibold">{f.title}</p>
                {wrong && (
                  <p className="flex items-start gap-2 text-sm text-muted-foreground">
                    <X className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-red-600 dark:text-red-400" strokeWidth={2.6} />
                    <span className="line-through decoration-red-600/70">{wrong}</span>
                  </p>
                )}
                <p className="flex items-start gap-2 text-sm font-medium">
                  <Check className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-green-700 dark:text-green-400" strokeWidth={2.8} />
                  <span>{right}</span>
                </p>
              </div>
            )
          })}
        </section>
      )}

      {showAboutMe && result.about_me && (
        <section className="space-y-1.5 rounded-2xl bg-muted/70 px-4 py-3.5">
          <p className="text-sm font-semibold">{ui.aboutMe}</p>
          <p className="text-sm leading-relaxed text-foreground/80">{result.about_me}</p>
          <p className="text-xs text-muted-foreground">{ui.aboutMeHint}</p>
        </section>
      )}

      {actions(result)}
    </Screen>
  )
}

// ─────────────────────────────────────────────
// Layout pieces
// ─────────────────────────────────────────────

/** A focused screen: close, three step bars, content, and the actions fixed at the bottom */
function Screen({ onBack, backLabel, step, progress, footer, children }: {
  onBack: () => void
  backLabel: string
  step?: number
  /** Progress inside the step, 0–1 */
  progress?: number
  footer?: React.ReactNode
  children: React.ReactNode
}) {
  const page = useContext(LayoutContext) === 'page'
  return (
    <div className={cn('mx-auto px-4', page ? 'max-w-2xl py-8 sm:py-12' : cn('max-w-lg', footer ? 'pb-36' : 'pb-10'))}>
      <header className="flex items-center gap-2.5 pt-3.5 pb-2">
        <button
          onClick={onBack}
          aria-label={backLabel}
          className="-ml-2.5 flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-accent"
        >
          <X className="h-[22px] w-[22px]" />
        </button>
        {step && (
          <div className="grid flex-1 grid-cols-3 gap-1.5" aria-hidden="true">
            {[1, 2, 3].map((s) => (
              <span key={s} className="h-1.5 overflow-hidden rounded-full bg-muted">
                <span
                  className="block h-full rounded-full bg-primary transition-all duration-500"
                  style={{ width: s < step ? '100%' : s === step ? `${Math.max(progress ?? 1, 0.1) * 100}%` : '0%' }}
                />
              </span>
            ))}
          </div>
        )}
      </header>
      <div className="space-y-5 pt-3">{children}</div>
      {footer && (page ? (
        // On the site: right under the task, like any form on a page
        <div className="pt-6">{footer}</div>
      ) : (
        <div className="fixed inset-x-0 bottom-0 z-40 bg-background/95 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
          <div className="mx-auto max-w-lg px-4">{footer}</div>
        </div>
      ))}
    </div>
  )
}

function StepTitle({ step, title, hint }: { step: string; title: string; hint: string }) {
  return (
    <div className="space-y-1.5">
      <p className="text-[13px] font-semibold text-primary">{step}</p>
      <h1 className="text-2xl font-bold leading-tight tracking-tight">{title}</h1>
      <p className="text-[15px] leading-relaxed text-muted-foreground">{hint}</p>
    </div>
  )
}

function SentenceLine({ text, onListen, listenLabel }: { text: string; onListen: () => void; listenLabel: string }) {
  return (
    <div className="flex items-start gap-3">
      <p className="flex-1 text-[23px] font-bold leading-snug tracking-tight">{text}</p>
      <button
        onClick={onListen}
        aria-label={listenLabel}
        className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full border border-border bg-card text-primary transition-colors hover:bg-accent"
      >
        <Volume2 className="h-5 w-5" />
      </button>
    </div>
  )
}
