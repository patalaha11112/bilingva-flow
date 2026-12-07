'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Check, ChevronRight, ClipboardCheck, Globe, HelpCircle, LogOut, MessageCircle, Moon, RotateCcw, Share2 } from 'lucide-react'
import { inviteLink, shareInvite } from '@/lib/invite'
import { useSupportUnread } from '@/hooks/use-support-unread'
import { PageHeader } from '@/components/page-header'
import { GoalIdeas } from '@/components/learning-goal'
import { useUser } from '@/hooks/use-user'
import { useT } from '@/hooks/use-t'
import { useShownLevel } from '@/hooks/use-home-extras'
import { LEVELS } from '@/core/constants'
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
import { applyTheme as saveTheme } from '@/lib/theme'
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
  const supportUnread = useSupportUnread()
  const shownLevel = useShownLevel()
  // One picker open at a time, right under its row
  const [openRow, setOpenRow] = useState<'learning' | 'level' | 'interface' | null>(null)
  const toggleRow = (row: 'learning' | 'level' | 'interface') => setOpenRow(r => (r === row ? null : row))

  const [isDark, setIsDark] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    setIsDark(document.documentElement.classList.contains('dark'))
  }, [])

  const applyTheme = (dark: boolean) => {
    setIsDark(dark)
    saveTheme(dark)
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

      <div className="mx-auto max-w-lg px-4 pt-2 pb-8">

        {/* LEARNING */}
        <GroupTitle>{t.settings.groupLearning}</GroupTitle>
        <section className="overflow-hidden rounded-2xl border border-border bg-card">
          <Row
            icon={<span className="text-xl leading-none">{getLearningLanguage(learningLang).flag}</span>}
            label={t.settings.learningRow}
            value={getLearningLanguage(learningLang).name[lang]}
            open={openRow === 'learning'}
            onClick={() => toggleRow('learning')}
          />
          {openRow === 'learning' && (
            <div className="space-y-3 px-4 pb-4">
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
                  <div className="space-y-2 rounded-xl bg-muted/60 p-3">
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
            </div>
          )}

          <Row
            divider
            icon={<span className="flex h-[26px] w-[26px] items-center justify-center rounded-lg bg-primary/12 text-[11px] font-bold text-primary">{level}</span>}
            label={t.settings.level}
            hint={t.settings.levelRowHint}
            value={<span className="font-semibold text-primary">{shownLevel}</span>}
            open={openRow === 'level'}
            onClick={() => toggleRow('level')}
          />
          {openRow === 'level' && (
            <div className="space-y-3 px-4 pb-4">
              <Link
                href={`/level-test?language=${learningLang}`}
                className="flex items-center gap-3 rounded-xl border border-primary/25 bg-primary/5 px-3 py-3 transition-colors hover:bg-primary/10"
              >
                <ClipboardCheck className="h-5 w-5 flex-shrink-0 text-primary" />
                <span className="flex-1">
                  <span className="block text-sm font-semibold">{t.settings.levelTest}</span>
                  <span className="block text-xs text-muted-foreground">{t.settings.levelTestHint}</span>
                </span>
                <ChevronRight className="h-4 w-4 text-primary" />
              </Link>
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
            </div>
          )}
        </section>

        {/* ABOUT ME */}
        <GroupTitle>{t.settings.aboutMe}</GroupTitle>
        <PersonaCard />
        <AutoSaveText
          key={profile?.id}
          initial={profile?.about_me ?? ''}
          onSave={(text) => updateProfile({ about_me: text.trim() || null })}
          label={t.settings.aboutMe}
          hint={t.settings.aboutMeHint}
          placeholder={t.settings.aboutMePlaceholder}
          maxLength={2000}
        />

        {/* MY GOAL */}
        <GroupTitle>{t.goal.title}</GroupTitle>
        <AutoSaveText
          key={`goal-${profile?.id}`}
          initial={profile?.learning_goal ?? ''}
          onSave={(text) => updateProfile({ learning_goal: text.trim() || null })}
          label={t.goal.title}
          hint={<GoalHint />}
          placeholder={t.goal.placeholder}
          maxLength={1000}
          rows={4}
          extra={(text, setText) => <GoalIdeas t={t} value={text} onChange={setText} />}
        />

        {/* APP */}
        <GroupTitle>{t.settings.groupApp}</GroupTitle>
        <section className="overflow-hidden rounded-2xl border border-border bg-card">
          <Row
            icon={<Globe className="h-[22px] w-[22px] text-muted-foreground" />}
            label={t.settings.interfaceLanguage}
            value={INTERFACE_LANGUAGES[lang].nativeName}
            open={openRow === 'interface'}
            onClick={() => toggleRow('interface')}
          />
          {openRow === 'interface' && (
            <div className="flex flex-wrap gap-2 px-4 pb-4">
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
          )}
          <div className="flex min-h-16 items-center gap-3 border-t border-border/60 px-4">
            <Moon className="h-[22px] w-[22px] text-muted-foreground" />
            <span className="flex-1 text-base">{t.settings.theme}</span>
            {mounted ? (
              <div role="group" aria-label={t.settings.theme} className="flex rounded-[10px] bg-muted p-[3px]">
                {[false, true].map((dark) => (
                  <button
                    key={String(dark)}
                    aria-pressed={isDark === dark}
                    onClick={() => applyTheme(dark)}
                    className={cn(
                      'h-9 rounded-lg px-3.5 text-sm transition-colors',
                      isDark === dark ? 'bg-card font-semibold shadow-sm' : 'font-medium text-muted-foreground'
                    )}
                  >
                    {dark ? t.settings.themeDark : t.settings.themeLight}
                  </button>
                ))}
              </div>
            ) : (
              <div className="h-[42px] w-40 animate-pulse rounded-[10px] bg-muted" />
            )}
          </div>
        </section>

        {/* SUPPORT */}
        <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-card">
          <Link href="/support" className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-accent/60">
            <span className="flex w-[26px] justify-center"><MessageCircle className="h-[22px] w-[22px] text-muted-foreground" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-base">{t.support.row}</span>
              <span className="block text-[13px] text-muted-foreground">{t.support.rowHint}</span>
            </span>
            {supportUnread && <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">{t.support.newReply}</span>}
            <ChevronRight className="h-[18px] w-[18px] text-muted-foreground/70" />
          </Link>
          <ShareRow />
        </section>

        {/* ACCOUNT */}
        <GroupTitle>{t.settings.groupAccount}</GroupTitle>
        <section className="overflow-hidden rounded-2xl border border-border bg-card">
          <button onClick={handleLogout} className="flex min-h-14 w-full items-center gap-3 px-4 text-left text-base transition-colors hover:bg-accent/60">
            <LogOut className="h-[22px] w-[22px] text-muted-foreground" />
            {t.settings.logout}
          </button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <button
                disabled={resetting}
                className="flex min-h-16 w-full items-center gap-3 border-t border-border/60 px-4 py-2.5 text-left text-destructive transition-colors hover:bg-destructive/5 disabled:opacity-50"
              >
                <RotateCcw className="h-[22px] w-[22px]" />
                <span>
                  <span className="block text-base font-medium">{resetting ? t.common.loading : t.settings.resetProgress}</span>
                  <span className="block text-[13px] text-muted-foreground">{t.settings.resetHint}</span>
                </span>
              </button>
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
                  {t.settings.reset}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </section>
        {resetError && <p className="mt-2 text-sm text-destructive">{t.common.error}</p>}

      </div>
    </>
  )
}

// ─────────────────────────────────────────────
// Rows
// ─────────────────────────────────────────────

// ─────────────────────────────────────────────
// Gender and birth year/month: optional, saved on change
// ─────────────────────────────────────────────

function PersonaCard() {
  const { profile, updateProfile } = useUser()
  const { t, locale } = useT()
  const ui = t.settings.persona
  const [failed, setFailed] = useState(false)
  // Before migration 20261207150000 the columns are missing: nothing to save into
  if (!profile || !('gender' in profile)) return null

  const save = async (updates: Parameters<typeof updateProfile>[0]) => setFailed(!(await updateProfile(updates)))
  const thisYear = new Date().getFullYear()
  const years = Array.from({ length: thisYear - 5 - 1930 + 1 }, (_, i) => thisYear - 5 - i)
  const monthName = (m: number) => new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date(2000, m - 1, 1))
  const selectClass = 'h-11 rounded-xl border border-border bg-background px-3 text-[15px] outline-none focus:ring-2 focus:ring-primary/30'

  return (
    <section className="mb-3 space-y-4 rounded-2xl border border-border bg-card p-4">
      <div className="space-y-2">
        <p className="text-sm font-semibold">{ui.gender}</p>
        <div className="flex gap-2">
          <OptionChip selected={profile.gender === 'female'} onClick={() => save({ gender: 'female' })}>{ui.female}</OptionChip>
          <OptionChip selected={profile.gender === 'male'} onClick={() => save({ gender: 'male' })}>{ui.male}</OptionChip>
          <OptionChip selected={!profile.gender} onClick={() => save({ gender: null })}>{ui.notSaid}</OptionChip>
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-sm font-semibold">{ui.birth}</p>
        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label={ui.year}
            value={profile.birth_year ?? ''}
            onChange={(e) => save({ birth_year: e.target.value ? Number(e.target.value) : null, ...(e.target.value ? {} : { birth_month: null }) })}
            className={selectClass}
          >
            <option value="">{ui.year}</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <select
            aria-label={ui.month}
            value={profile.birth_month ?? ''}
            disabled={!profile.birth_year}
            onChange={(e) => save({ birth_month: e.target.value ? Number(e.target.value) : null })}
            className={cn(selectClass, 'disabled:opacity-50')}
          >
            <option value="">{ui.month}</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
          </select>
        </div>
      </div>
      <p className="text-[13px] leading-relaxed text-muted-foreground">{ui.hint}</p>
      {failed && <p className="text-xs text-destructive">{t.common.saveFailed}</p>}
    </section>
  )
}

function GroupTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mx-2 mt-5 mb-1.5 text-[13px] font-semibold text-muted-foreground first:mt-2">{children}</h2>
}

function Row({ icon, label, hint, value, open, onClick, divider }: {
  icon: React.ReactNode
  label: string
  hint?: string
  value: React.ReactNode
  open: boolean
  onClick: () => void
  divider?: boolean
}) {
  return (
    <button
      onClick={onClick}
      aria-expanded={open}
      className={cn(
        'flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-accent/60',
        divider && 'border-t border-border/60'
      )}
    >
      <span className="flex w-[26px] justify-center">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-base">{label}</span>
        {hint && <span className="block text-[13px] text-muted-foreground">{hint}</span>}
      </span>
      <span className="text-[15px] text-muted-foreground">{value}</span>
      <ChevronRight className={cn('h-[18px] w-[18px] text-muted-foreground/70 transition-transform', open && 'rotate-90')} />
    </button>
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
// About me / My goal — a free text saved a second after typing stops
// ─────────────────────────────────────────────

/** The goal's hint with a "?" that opens how it is used */
function GoalHint() {
  const { t } = useT()
  const [open, setOpen] = useState(false)
  return (
    <span className="block space-y-2">
      <span className="flex items-start gap-2">
        <span className="flex-1">{t.goal.hint}</span>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={t.goal.helpLabel}
          title={t.goal.helpLabel}
          className={cn('-mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors', open ? 'bg-primary/12 text-primary' : 'text-muted-foreground hover:text-foreground')}
        >
          <HelpCircle className="h-5 w-5" />
        </button>
      </span>
      {open && <span className="block rounded-xl bg-muted/70 px-3.5 py-3 text-[13.5px] leading-relaxed text-foreground/85">{t.goal.help}</span>}
    </span>
  )
}

function AutoSaveText({ initial, onSave, label, hint, placeholder, maxLength, rows = 5, extra }: {
  initial: string
  onSave: (text: string) => Promise<boolean>
  label: string
  hint: React.ReactNode
  placeholder: string
  maxLength: number
  rows?: number
  /** Shown between the hint and the field, e.g. ideas that fill it in */
  extra?: (text: string, setText: (text: string) => void) => React.ReactNode
}) {
  const { t } = useT()
  const [text, setText] = useState(initial)
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle')
  // What the server has, and what is waiting to be saved
  const savedRef = useRef(initial.trim())
  const pendingRef = useRef<string | null>(null)

  const save = useCallback(async (value: string) => {
    pendingRef.current = null
    if (value.trim() === savedRef.current) return
    setState('saving')
    const ok = await onSave(value)
    if (ok) savedRef.current = value.trim()
    setState(ok ? 'saved' : 'failed')
  }, [onSave])

  // Saves a second after typing stops
  useEffect(() => {
    if (text.trim() === savedRef.current) return
    pendingRef.current = text
    const timer = setTimeout(() => save(text), 1000)
    return () => clearTimeout(timer)
  }, [text, save])

  // Leaving the page doesn't lose the last words
  useEffect(() => () => {
    if (pendingRef.current !== null) onSave(pendingRef.current)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const status = state === 'saving' ? t.settings.saving
    : state === 'saved' ? t.settings.saved
    : state === 'failed' ? t.common.saveFailed
    : t.settings.autoSave

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="text-sm leading-relaxed text-foreground/80">{hint}</div>
      {extra?.(text, setText)}
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => { if (pendingRef.current !== null) save(text) }}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        aria-label={label}
        className="w-full resize-y rounded-xl border border-border bg-background px-3.5 py-3 text-base leading-relaxed outline-none focus:ring-2 focus:ring-primary/30"
      />
      <div className="flex items-center justify-between gap-2">
        {text ? (
          <button onClick={() => setText('')} className="h-10 text-sm font-medium text-muted-foreground hover:text-foreground">
            {t.settings.clear}
          </button>
        ) : <span />}
        <span className={cn('flex items-center gap-1 text-[13px]', state === 'failed' ? 'text-destructive' : state === 'saved' ? 'text-green-700 dark:text-green-400' : 'text-muted-foreground')}>
          {state === 'saved' && <Check className="h-3.5 w-3.5" strokeWidth={2.8} />}
          {status}
        </span>
      </div>
    </section>
  )
}

/** Invite a friend: the phone's share sheet, or the link copied */
function ShareRow() {
  const { t } = useT()
  const { user } = useUser()
  const [note, setNote] = useState<'copied' | 'failed' | null>(null)
  const ui = t.settings.share

  const share = async () => {
    if (!user) return
    const result = await shareInvite({ url: inviteLink(user.id), title: t.campaign.inviteTitle, text: t.campaign.inviteText })
    if (result === 'copied' || result === 'failed') {
      setNote(result)
      setTimeout(() => setNote(null), 3000)
    }
  }

  return (
    <button onClick={share} className="flex min-h-14 w-full items-center gap-3 border-t border-border/60 px-4 py-2.5 text-left transition-colors hover:bg-accent/60">
      <span className="flex w-[26px] justify-center"><Share2 className="h-[22px] w-[22px] text-muted-foreground" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-base">{ui.row}</span>
        <span className={cn('block text-[13px]', note === 'copied' ? 'font-medium text-green-700 dark:text-green-400' : note === 'failed' ? 'text-destructive' : 'text-muted-foreground')} aria-live="polite">
          {note === 'copied' ? t.campaign.linkCopied : note === 'failed' ? ui.failed : ui.hint}
        </span>
      </span>
      <ChevronRight className="h-[18px] w-[18px] text-muted-foreground/70" />
    </button>
  )
}
