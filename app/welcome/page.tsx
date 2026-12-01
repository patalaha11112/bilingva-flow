'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Check, ChevronLeft, ChevronRight, ClipboardCheck } from 'lucide-react'
import { Brand } from '@/components/auth-shell'
import { cn } from '@/lib/utils'
import { useUser } from '@/hooks/use-user'
import { useT } from '@/hooks/use-t'
import { BigOption, LevelList } from '@/components/level-list'
import {
  INTERFACE_LANGUAGES,
  INTERFACE_LANG_CODES,
  LEARNING_CHOICES,
  LEARNING_LANGUAGES,
  getLearningLanguage,
  type LearningChoice,
} from '@/lib/languages'
import type { LearningLang, Level } from '@/types/database'

type Step = 'interface' | 'learn' | 'variant' | 'level'

/** Steps on the progress bar; choosing a variant is part of 'learn' */
const BAR: Step[] = ['interface', 'learn', 'level']

/** First visit: your language → the language you learn → level test or a level */
export default function WelcomePage() {
  const router = useRouter()
  const { user, activeLanguage, interfaceLang, isLoading, updateProfile, setActiveLanguage, updateLevel } = useUser()
  const { t } = useT()
  const ui = t.welcome

  const [step, setStep] = useState<Step>('interface')
  const [learn, setLearn] = useState<LearningLang | null>(null)
  // A language with variants (Portuguese) picked in the 'learn' step
  const [family, setFamily] = useState<LearningChoice | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)

  // Already set up (or signed out): nothing to do here
  useEffect(() => {
    if (isLoading) return
    if (!user) router.replace('/login')
    else if (activeLanguage) router.replace('/')
  }, [isLoading, user, activeLanguage, router])

  if (isLoading || !user || activeLanguage) return null

  const learnOptions = LEARNING_CHOICES.filter((c) => !c.codes.includes(interfaceLang as LearningLang))
  const back: Record<Step, Step> = { interface: 'interface', learn: 'interface', variant: 'learn', level: family ? 'variant' : 'learn' }

  const chooseLevel = async (level: Level) => {
    if (!learn) return
    setSaving(true)
    setSaveFailed(false)
    if (!(await setActiveLanguage(learn))) {
      setSaving(false)
      setSaveFailed(true)
      return
    }
    await updateLevel(learn, level)
    router.replace('/')
  }

  return (
    <div className="mx-auto max-w-lg space-y-6 px-4 pt-3.5 pb-10">
      <div className="flex h-11 items-center gap-2.5">
        {step === 'interface' ? (
          <Brand />
        ) : (
          <button
            onClick={() => setStep(back[step])}
            aria-label={ui.back}
            className="-ml-2.5 flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-accent"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}
        <div className="ml-auto grid w-28 grid-cols-3 gap-1.5" aria-hidden="true">
          {BAR.map((s, i) => (
            <span key={s} className={cn(
              'h-1.5 rounded-full',
              i <= BAR.indexOf(step === 'variant' ? 'learn' : step) ? 'bg-primary' : 'bg-muted'
            )} />
          ))}
        </div>
      </div>

      {step === 'interface' && (
        <section className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-[13px] font-semibold text-primary">{ui.title}</p>
            <h1 className="text-[28px] font-bold leading-tight tracking-tight">{ui.interfaceTitle}</h1>
            <p className="text-base text-muted-foreground">{ui.interfaceHint}</p>
          </div>
          <div className="space-y-2">
            {INTERFACE_LANG_CODES.map((code) => (
              <BigOption
                key={code}
                selected={interfaceLang === code}
                onClick={async () => {
                  if (code !== interfaceLang) await updateProfile({ interface_language: code })
                  setStep('learn')
                }}
              >
                <span className="text-[26px] leading-none">{INTERFACE_LANGUAGES[code].flag}</span>
                <span className="flex-1 text-[17px] font-semibold">{INTERFACE_LANGUAGES[code].nativeName}</span>
                {interfaceLang === code && <Check className="h-5 w-5 text-primary" strokeWidth={2.6} />}
              </BigOption>
            ))}
          </div>
        </section>
      )}

      {step === 'learn' && (
        <section className="space-y-4">
          <h1 className="text-[28px] font-bold leading-tight tracking-tight">{ui.learnTitle}</h1>
          <div className="space-y-2">
            {learnOptions.map((choice) => (
              <BigOption
                key={choice.id}
                selected={!!learn && choice.codes.includes(learn)}
                onClick={() => {
                  if (choice.codes.length > 1) { setFamily(choice); setStep('variant') }
                  else { setFamily(null); setLearn(choice.codes[0]); setStep('level') }
                }}
              >
                <span className="text-[26px] leading-none">{choice.flag}</span>
                <span className="flex-1 text-[17px] font-semibold">{choice.name[interfaceLang]}</span>
                {choice.codes.length > 1 && <ChevronRight className="h-4 w-4 text-muted-foreground" />}
              </BigOption>
            ))}
          </div>
        </section>
      )}

      {step === 'variant' && family && (
        <section className="space-y-4">
          <div>
            <h1 className="text-[28px] font-bold leading-tight tracking-tight">{ui.variantTitle}</h1>
            <p className="mt-1.5 text-base text-muted-foreground">{family.name[interfaceLang]}</p>
          </div>
          <div className="space-y-2">
            {family.codes.map((code) => {
              const variant = getLearningLanguage(code).variant
              return (
                <BigOption key={code} selected={learn === code} onClick={() => { setLearn(code); setStep('level') }}>
                  <span className="text-[26px] leading-none">{LEARNING_LANGUAGES[code].flag}</span>
                  <span className="flex-1">
                    <span className="block text-[17px] font-semibold">{variant?.label[interfaceLang]}</span>
                    <span className="block text-[13px] text-muted-foreground">{variant?.hint[interfaceLang]}</span>
                  </span>
                </BigOption>
              )
            })}
          </div>
        </section>
      )}

      {step === 'level' && learn && (
        <section className="space-y-4">
          <h1 className="text-[28px] font-bold leading-tight tracking-tight">{ui.levelTitle}</h1>
          {saveFailed && <p className="text-sm text-destructive">{t.common.saveFailed}</p>}

          <button
            onClick={() => router.push(`/level-test?language=${learn}&from=welcome`)}
            disabled={saving}
            className="w-full space-y-3 rounded-2xl border-[1.5px] border-primary bg-primary/[0.06] p-5 text-left transition-colors hover:bg-primary/10 disabled:opacity-50"
          >
            <span className="flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5 text-primary" />
              <span className="text-[17px] font-bold">{ui.testTitle}</span>
              <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">{ui.recommended}</span>
            </span>
            <span className="block text-[15px] leading-snug text-foreground/80">{ui.testText}</span>
            <span className="flex h-12 items-center justify-center gap-1.5 rounded-xl bg-primary text-base font-semibold text-primary-foreground">
              {ui.testTitle} <ArrowRight className="h-5 w-5" />
            </span>
          </button>

          <p className="pt-3 text-center text-sm font-semibold text-muted-foreground">{ui.orChoose}</p>

          <LevelList onChoose={chooseLevel} disabled={saving} />
        </section>
      )}
    </div>
  )
}
