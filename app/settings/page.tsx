'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ChevronRight, ClipboardCheck, LogOut, Sun, Moon } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { useUser } from '@/hooks/use-user'
import { useT } from '@/hooks/use-t'
import { LEVELS } from '@/core/constants'
import { Button } from '@/components/ui/button'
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
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'
import { cacheClear } from '@/lib/client-cache'
import {
  INTERFACE_LANGUAGES,
  INTERFACE_LANG_CODES,
  LEARNING_CHOICES,
  LEARNING_LANGUAGES,
  getLearningLanguage,
  type LearningChoice,
  type LearningLang,
} from '@/lib/languages'


export default function SettingsPage() {
  const router = useRouter()
  const { profile, interfaceLang: lang, learningLang, level, updateProfile, updateLevel, setActiveLanguage, isLoading, refetch } = useUser()
  const { t } = useT()

  const [isDark, setIsDark] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    setIsDark(document.documentElement.classList.contains('dark'))
  }, [])

  const applyTheme = (dark: boolean) => {
    setIsDark(dark)
    if (dark) {
      document.documentElement.classList.add('dark')
      localStorage.setItem('theme', 'dark')
    } else {
      document.documentElement.classList.remove('dark')
      localStorage.setItem('theme', 'light')
    }
  }

  const [resetting, setResetting] = useState(false)
  // A language with variants opened in the picker, before a variant is chosen
  const [openFamily, setOpenFamily] = useState<LearningChoice | null>(null)
  const [langFailed, setLangFailed] = useState(false)
  const switchLanguage = async (code: LearningLang) => {
    setOpenFamily(null)
    setLangFailed(!(await setActiveLanguage(code)))
  }
  const [resetError, setResetError] = useState(false)

  // Wipes progress and settings; with no learning language the app opens the welcome screen
  const handleReset = async () => {
    setResetting(true)
    setResetError(false)
    const res = await fetch('/api/account/reset', { method: 'POST' }).catch(() => null)
    if (!res?.ok) {
      setResetError(true)
      setResetting(false)
      return
    }
    cacheClear()
    await refetch()
    router.replace('/welcome')
  }

  const handleLogout = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }


  if (isLoading) {
    return (
      <>
        <PageHeader title={t.settings.title} back />
        <div className="mx-auto max-w-lg px-4 py-6 space-y-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-muted animate-pulse" />
          ))}
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader title={t.settings.title} back />

      <div className="mx-auto max-w-lg px-4 py-6 space-y-4">

        {/* Interface Language */}
        <section className="rounded-2xl bg-card shadow-sm p-4 space-y-3">
          <p className="text-sm font-medium">{t.settings.interfaceLanguage}</p>
          <div className="flex flex-wrap gap-2">
            {INTERFACE_LANG_CODES.map((value) => (
              <OptionChip
                key={value}
                selected={lang === value}
                onClick={() => updateProfile({ interface_language: value })}
              >
                <span>{INTERFACE_LANGUAGES[value].flag}</span>
                <span>{INTERFACE_LANGUAGES[value].nativeName}</span>
              </OptionChip>
            ))}
          </div>
        </section>

        {/* Learning Language */}
        <section className="rounded-2xl bg-card shadow-sm p-4 space-y-3">
          <p className="text-sm font-medium">{t.settings.learningLanguage}</p>
          <div className="flex flex-wrap gap-2">
            {LEARNING_CHOICES.map((choice) => {
              const current = choice.codes.includes(learningLang)
              return (
                <OptionChip
                  key={choice.id}
                  selected={openFamily ? openFamily.id === choice.id : current}
                  onClick={() => {
                    if (choice.codes.length > 1) setOpenFamily(current ? null : choice)
                    else switchLanguage(choice.codes[0])
                  }}
                >
                  <span>{choice.flag}</span>
                  <span>{choice.name[lang]}</span>
                </OptionChip>
              )
            })}
          </div>
          {(() => {
            // Variants of the chosen (or just opened) language
            const family = openFamily ?? LEARNING_CHOICES.find((c) => c.codes.length > 1 && c.codes.includes(learningLang))
            if (!family) return null
            return (
              <div className="space-y-2 rounded-xl bg-muted/50 p-3">
                <p className="text-xs font-medium text-muted-foreground">{t.welcome.variantTitle}</p>
                <div className="flex flex-wrap gap-2">
                  {family.codes.map((code) => (
                    <OptionChip
                      key={code}
                      selected={!openFamily && learningLang === code}
                      onClick={() => switchLanguage(code)}
                    >
                      <span>{LEARNING_LANGUAGES[code].flag}</span>
                      <span>{getLearningLanguage(code).variant?.label[lang]}</span>
                    </OptionChip>
                  ))}
                </div>
              </div>
            )
          })()}
          {langFailed && <p className="text-xs text-destructive">{t.common.saveFailed}</p>}
        </section>

        {/* Level */}
        <section className="rounded-2xl bg-card shadow-sm p-4 space-y-3">
          <p className="text-sm font-medium">{t.settings.level}</p>
          <div className="grid grid-cols-3 gap-2">
            {LEVELS.map((lvl) => (
              <LevelChip
                key={lvl}
                level={lvl}
                description={t.levels[lvl]}
                selected={level === lvl}
                onClick={() => updateLevel(learningLang, lvl)}
              />
            ))}
          </div>
          <Link
            href={`/level-test?language=${learningLang}`}
            className="flex items-center gap-3 rounded-xl border border-primary/25 bg-primary/5 px-3 py-3 transition-colors hover:bg-primary/10"
          >
            <ClipboardCheck className="h-5 w-5 flex-shrink-0 text-primary" />
            <span className="flex-1">
              <span className="block text-sm font-medium">{t.settings.levelTest}</span>
              <span className="block text-xs text-muted-foreground">{t.settings.levelTestHint}</span>
            </span>
            <ChevronRight className="h-4 w-4 text-primary" />
          </Link>
        </section>

        {/* About me */}
        <AboutMe
          key={profile?.id}
          initial={profile?.about_me ?? ''}
          onSave={(text) => updateProfile({ about_me: text.trim() || null })}
        />

        {/* Theme */}
        <section className="rounded-2xl bg-card shadow-sm p-4 space-y-3">
          <p className="text-sm font-medium">{t.settings.theme}</p>
          {mounted ? (
            <div className="flex gap-2">
              <OptionChip selected={!isDark} onClick={() => applyTheme(false)}>
                <Sun className="h-4 w-4" />
                <span>{t.settings.themeLight}</span>
              </OptionChip>
              <OptionChip selected={isDark} onClick={() => applyTheme(true)}>
                <Moon className="h-4 w-4" />
                <span>{t.settings.themeDark}</span>
              </OptionChip>
            </div>
          ) : (
            <div className="flex gap-2">
              <div className="h-11 flex-1 rounded-xl bg-muted animate-pulse" />
              <div className="h-11 flex-1 rounded-xl bg-muted animate-pulse" />
            </div>
          )}
        </section>

        {/* Logout */}
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 rounded-2xl border border-border bg-card shadow-sm px-4 py-3.5 text-sm font-medium text-muted-foreground hover:text-foreground hover:border-border/70 transition-all active:scale-[0.98]"
        >
          <LogOut className="h-4 w-4" />
          {t.settings.logout}
        </button>

        {/* Reset progress */}
        <section className="rounded-2xl bg-card shadow-sm p-4 space-y-3 border border-destructive/25">
          <p className="text-sm font-medium text-destructive">{t.settings.resetProgress}</p>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" className="w-full" disabled={resetting}>
                {resetting ? t.common.loading : t.settings.reset}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t.settings.resetConfirmTitle}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t.settings.resetConfirmMessage}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t.common.cancel}</AlertDialogCancel>
                <AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={handleReset}>
                  {t.common.confirm}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          {resetError && <p className="text-sm text-destructive">{t.common.error}</p>}
        </section>

      </div>
    </>
  )
}

// ─────────────────────────────────────────────
// Chip components
// ─────────────────────────────────────────────

function OptionChip({
  selected,
  onClick,
  children,
}: {
  selected: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2.5 px-2 text-sm font-medium transition-all active:scale-[0.97]',
        selected
          ? 'border-primary bg-primary text-primary-foreground shadow-sm'
          : 'border-border bg-background text-foreground/75 hover:bg-accent hover:text-foreground'
      )}
    >
      {children}
    </button>
  )
}

function LevelChip({
  level,
  description,
  selected,
  onClick,
}: {
  level: string
  description: string
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex flex-col items-center gap-1 rounded-xl border py-3 px-1 transition-all active:scale-[0.97]',
        selected
          ? 'border-primary bg-primary text-primary-foreground shadow-sm'
          : 'border-border bg-background hover:bg-accent'
      )}
    >
      <span className="text-base font-bold leading-none">{level}</span>
      <span className={cn(
        'text-[10px] font-medium leading-tight text-center px-0.5',
        selected ? 'text-primary-foreground/75' : 'text-muted-foreground'
      )}>
        {description}
      </span>
    </button>
  )
}

// ─────────────────────────────────────────────
// About me — one free text, filled in by the level test
// ─────────────────────────────────────────────

function AboutMe({ initial, onSave }: { initial: string; onSave: (text: string) => Promise<boolean> }) {
  const { t } = useT()
  const [text, setText] = useState(initial)
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const changed = text.trim() !== initial.trim()

  const save = async (value: string) => {
    setState('saving')
    const ok = await onSave(value)
    setState(ok ? 'saved' : 'idle')
  }

  return (
    <section className="rounded-2xl bg-card shadow-sm p-4 space-y-3">
      <div>
        <p className="text-sm font-medium">{t.settings.aboutMe}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{t.settings.aboutMeHint}</p>
      </div>
      <textarea
        value={text}
        onChange={(e) => { setText(e.target.value); setState('idle') }}
        placeholder={t.settings.aboutMePlaceholder}
        rows={5}
        maxLength={2000}
        className="w-full resize-y rounded-xl border border-border bg-background px-3 py-2.5 text-sm leading-relaxed outline-none focus:border-primary"
      />
      <div className="flex items-center gap-2">
        <Button size="sm" disabled={!changed || state === 'saving'} onClick={() => save(text)}>
          {t.settings.save}
        </Button>
        {text && (
          <Button size="sm" variant="ghost" disabled={state === 'saving'} onClick={() => { setText(''); save('') }}>
            {t.settings.clear}
          </Button>
        )}
        {state === 'saved' && !changed && <span className="text-xs text-green-600 dark:text-green-400">✓ {t.settings.saved}</span>}
      </div>
    </section>
  )
}
