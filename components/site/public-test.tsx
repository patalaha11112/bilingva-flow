'use client'

import { useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Award, Clock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getMessages } from '@/locales'
import { INTERFACE_LANGUAGES, INTERFACE_LANG_CODES, LEARNING_LANG_CODES, getLearningLanguage } from '@/lib/languages'
import { readSignupSource } from '@/lib/signup-source'
import { validPair } from '@/lib/public-test'
import { signupHref, sitePath, type ContentLang } from '@/lib/site/config'
import { Container, ButtonLink, Eyebrow } from '@/components/site/ui'
import { AiProgress } from '@/components/ai-progress'
import { LevelTestRunner, testApiError, TestApiError, type GradeBody } from '@/components/level-test/runner'
import type { PageContent } from '@/lib/site/pages'
import type { InterfaceLang, LearningLang } from '@/types/database'
import type { PlacementResult, PlacementTest } from '@/types/placement'
import type { TranslationVerdict } from '@/core/placement-ladder'

type Stage =
  | { kind: 'setup'; error?: string }
  | { kind: 'starting' }
  | { kind: 'running'; session: string; test: PlacementTest }
  | { kind: 'limit' }

/** The browser's language when the app speaks it, else English (the server renders English) */
function browserLang(): InterfaceLang {
  const code = navigator.language.slice(0, 2).toLowerCase()
  return (INTERFACE_LANG_CODES as string[]).includes(code) ? (code as InterfaceLang) : 'en'
}
const noSubscribe = () => () => {}

/**
 * The open level test on the site: choose the languages, take the same
 * adaptive test as in the app, then get a certificate (name + email) to share.
 */
export function PublicLevelTest({ lang, c }: { lang: ContentLang; c: PageContent }) {
  const router = useRouter()
  const t = getMessages(lang as InterfaceLang)
  const [language, setLanguage] = useState<LearningLang>('es')
  const guess = useSyncExternalStore(noSubscribe, browserLang, () => 'en' as InterfaceLang)
  const [chosen, setNative] = useState<InterfaceLang | null>(null)
  const [stage, setStage] = useState<Stage>({ kind: 'setup' })
  // A language can't be tested through itself: then the first other one
  const wanted = chosen ?? guess
  const native = validPair(language, wanted) ? wanted : INTERFACE_LANG_CODES.find((l) => validPair(language, l)) ?? 'en'
  const pairOk = validPair(language, native)

  const start = async () => {
    setStage({ kind: 'starting' })
    try {
      const res = await fetch('/api/public/level-test/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language, interface_language: native, source: readSignupSource() }),
      })
      if (res.status === 429) return setStage({ kind: 'limit' })
      if (!res.ok) throw new Error()
      const data = await res.json() as { session: string; test: PlacementTest }
      setStage({ kind: 'running', session: data.session, test: data.test })
      window.scrollTo({ top: 0 })
    } catch {
      setStage({ kind: 'setup', error: t.levelTest.errors.unavailable })
    }
  }

  if (stage.kind === 'starting') {
    return (
      <div className="mx-auto max-w-lg px-4 py-24">
        <AiProgress steps={t.levelTest.preparingSteps} hint={t.levelTest.preparingHint} />
      </div>
    )
  }

  if (stage.kind === 'running') {
    const { session } = stage
    const post = async <T,>(path: string, body: object): Promise<T> => {
      const res = await fetch(`/api/public/level-test/${path}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ session, ...body }),
      })
      if (!res.ok) throw await testApiError(res)
      return res.json() as Promise<T>
    }
    return (
      <LevelTestRunner
        layout="page"
        t={t}
        language={language}
        initialTest={stage.test}
        check={async (id, text) => (await post<{ verdict: TranslationVerdict }>('check', { id, text })).verdict}
        grade={(body: GradeBody) => post<PlacementResult>('grade', { ...body, translations: body.translations.map(({ id, text }) => ({ id, text })) })}
        onExit={() => setStage({ kind: 'setup' })}
        showAboutMe={false}
        actions={() => (
          <CertificateForm
            c={c}
            onDone={(shareId) => router.push(sitePath(lang, 'certificate', shareId))}
            submit={(form) => post<{ shareId: string }>('certificate', form).then((d) => d.shareId)}
          />
        )}
      />
    )
  }

  return (
    <Container className="max-w-3xl space-y-10 py-16 sm:py-20">
      <header className="space-y-4 text-center">
        <Eyebrow>{c['hero.eyebrow']}</Eyebrow>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{c['hero.title']}</h1>
        <p className="text-lg leading-relaxed text-muted-foreground sm:text-xl">{c['hero.subtitle']}</p>
        <p className="flex items-center justify-center gap-5 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-primary" /> {t.levelTest.introBadge}</span>
          <span className="flex items-center gap-1.5"><Award className="h-4 w-4 text-primary" /> A1 – C2</span>
        </p>
      </header>

      {stage.kind === 'limit' ? (
        <section className="space-y-4 rounded-[2rem] border border-border bg-card p-8 text-center">
          <h2 className="text-2xl font-bold tracking-tight">{c['limit.title']}</h2>
          <p className="leading-relaxed text-muted-foreground">{c['limit.text']}</p>
          <ButtonLink href={signupHref('level-test-limit')} size="lg">{c['limit.button']}</ButtonLink>
        </section>
      ) : (
        <section className="space-y-7 rounded-[2rem] border border-border bg-card p-6 sm:p-9">
          <Choice label={c['setup.learn']}>
            {LEARNING_LANG_CODES.map((code) => {
              const info = getLearningLanguage(code)
              return (
                <Chip key={code} on={language === code} onClick={() => setLanguage(code)}>
                  <span aria-hidden="true">{info.flag}</span> {info.name[lang as InterfaceLang]}
                </Chip>
              )
            })}
          </Choice>
          <Choice label={c['setup.native']} hint={c['setup.nativeHint']}>
            {INTERFACE_LANG_CODES.map((code) => (
              <Chip key={code} on={native === code} onClick={() => setNative(code)} disabled={!validPair(language, code)}>
                <span aria-hidden="true">{INTERFACE_LANGUAGES[code].flag}</span> {INTERFACE_LANGUAGES[code].nativeName}
              </Chip>
            ))}
          </Choice>
          {stage.error && <p className="text-sm text-destructive" role="alert">{stage.error}</p>}
          <div className="space-y-3">
            <button
              type="button"
              onClick={start}
              disabled={!pairOk}
              className="inline-flex h-13 w-full items-center justify-center gap-2 rounded-full bg-primary px-7 text-base font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {c['setup.start']} <ArrowRight className="h-5 w-5" />
            </button>
            <p className="text-center text-sm leading-relaxed text-muted-foreground">{c['setup.note']}</p>
          </div>
        </section>
      )}
    </Container>
  )
}

function Choice({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-[15px] font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </fieldset>
  )
}

function Chip({ on, onClick, disabled, children }: { on: boolean; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex h-11 items-center gap-2 rounded-full border px-4 text-[15px] transition-colors disabled:cursor-not-allowed disabled:opacity-40',
        on ? 'border-primary bg-primary/10 font-semibold text-primary' : 'border-border bg-background hover:bg-accent'
      )}
    >
      {children}
    </button>
  )
}

/** After the result: name and email → the certificate page */
function CertificateForm({ c, submit, onDone }: {
  c: PageContent
  submit: (form: { name: string; email: string; consent: boolean }) => Promise<string>
  onDone: (shareId: string) => void
}) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(false)

  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    setSending(true)
    setError(false)
    try {
      onDone(await submit({ name: name.trim(), email: email.trim(), consent }))
    } catch (err) {
      setError(true)
      setSending(false)
      if (!(err instanceof TestApiError)) console.error(err)
    }
  }

  const input = 'h-12 w-full rounded-xl border-[1.5px] border-border bg-background px-3.5 text-[16px] outline-none focus:border-primary'
  return (
    <>
      <form onSubmit={send} className="space-y-4 rounded-3xl border-2 border-primary/40 bg-card p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl bg-primary/12 text-primary"><Award className="h-6 w-6" /></span>
          <div className="space-y-1">
            <h2 className="text-xl font-bold">{c['cert.title']}</h2>
            <p className="text-[15px] leading-relaxed text-muted-foreground">{c['cert.text']}</p>
          </div>
        </div>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">{c['cert.name']}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} autoComplete="name" className={input} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">{c['cert.email']}</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={254} autoComplete="email" className={input} />
        </label>
        <label className="flex items-start gap-3 text-sm leading-relaxed text-foreground/80">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-4 w-4 accent-[var(--primary)]" />
          {c['cert.consent']}
        </label>
        {error && <p className="text-sm text-destructive" role="alert">{c['cert.error']}</p>}
        <button type="submit" disabled={sending || !name.trim() || !email.trim()}
          className="flex h-13 w-full items-center justify-center rounded-full bg-primary text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50">
          {c['cert.button']}
        </button>
        <p className="text-center text-xs text-muted-foreground">{c['cert.privacy']}</p>
      </form>
      <section className="space-y-3 rounded-3xl bg-muted/70 p-5 text-center sm:p-6">
        <h2 className="text-lg font-bold">{c['next.title']}</h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">{c['next.text']}</p>
        <ButtonLink href={signupHref('level-test-result')}>{c['next.button']}</ButtonLink>
      </section>
    </>
  )
}
