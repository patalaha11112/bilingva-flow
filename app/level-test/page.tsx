'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useUser } from '@/hooks/use-user'
import { useT } from '@/hooks/use-t'
import { LEARNING_LANG_CODES } from '@/lib/languages'
import { Button } from '@/components/ui/button'
import { LevelList } from '@/components/level-list'
import { LevelTestRunner, testApiError, type GradeBody } from '@/components/level-test/runner'
import type { LearningLang, Level } from '@/types/database'
import type { PlacementResult, PlacementTest } from '@/types/placement'
import type { TranslationVerdict } from '@/core/placement-ladder'
import { personaFrom } from '@/components/persona-fields'

export default function LevelTestPage() {
  return (
    <Suspense fallback={null}>
      <LevelTest />
    </Suspense>
  )
}

/** The level test in the app: the result can become the learner's level */
function LevelTest() {
  const router = useRouter()
  const params = useSearchParams()
  const { user, profile, isLoading, interfaceLang, learningLang, level: currentLevel, activeLanguage, setActiveLanguage, updateLevel, updateProfile, refetch } = useUser()
  const { t } = useT()
  const ui = t.levelTest

  const fromWelcome = params.get('from') === 'welcome'
  const paramLang = params.get('language') as LearningLang | null
  const language: LearningLang = paramLang && LEARNING_LANG_CODES.includes(paramLang) ? paramLang : learningLang

  const [choosing, setChoosing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [applyFailed, setApplyFailed] = useState(false)

  useEffect(() => {
    if (!isLoading && !user) router.replace('/login')
  }, [isLoading, user, router])

  const exit = () => router.push(fromWelcome ? '/welcome' : '/settings')

  const load = async () => {
    const res = await fetch(`/api/placement?language=${language}&interface_lang=${interfaceLang}`)
    if (!res.ok) throw await testApiError(res)
    return await res.json() as PlacementTest
  }

  const check = async (id: string, text: string) => {
    const res = await fetch('/api/placement/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language, interface_language: interfaceLang, id, text }),
    })
    if (!res.ok) throw await testApiError(res)
    return ((await res.json()) as { verdict: TranslationVerdict }).verdict
  }

  const grade = async (body: GradeBody) => {
    const res = await fetch('/api/placement', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language, interface_language: interfaceLang, ...body }),
    })
    if (!res.ok) throw await testApiError(res)
    return await res.json() as PlacementResult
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

  return (
    <LevelTestRunner
      t={t}
      language={language}
      load={load}
      check={check}
      grade={grade}
      onExit={exit}
      // The test may have filled in "about me"
      onGraded={() => refetch({ silent: true })}
      goal={{ initial: profile?.learning_goal ?? '', save: (text) => { updateProfile({ learning_goal: text || null }) } }}
      // Before migration 20261207150000 there is nowhere to save it
      persona={profile && 'gender' in profile ? {
        initial: personaFrom(profile),
        save: (value) => { updateProfile({ ...value, ...('persona_asked_at' in profile ? { persona_asked_at: new Date().toISOString() } : {}) }) },
      } : undefined}
      actions={(result) => {
        const sameLevel = !fromWelcome && result.level === currentLevel && activeLanguage?.learning_language === language
        return (
          <>
            {applyFailed && <p className="text-center text-sm text-destructive">{t.common.saveFailed}</p>}
            {choosing ? (
              <LevelList onChoose={applyLevel} disabled={saving} current={result.level} />
            ) : sameLevel ? (
              <Button className="h-14 w-full text-base font-semibold" onClick={() => router.replace('/settings')}>
                {ui.done}
              </Button>
            ) : (
              <div className="space-y-1">
                <Button className="h-14 w-full text-base font-semibold" disabled={saving} onClick={() => applyLevel(result.level)}>
                  {ui.startWith(result.level)}
                </Button>
                <Button variant="ghost" className="h-11 w-full text-[15px] font-semibold text-primary" disabled={saving} onClick={() => setChoosing(true)}>
                  {ui.chooseOther}
                </Button>
              </div>
            )}
          </>
        )
      }}
    />
  )
}
