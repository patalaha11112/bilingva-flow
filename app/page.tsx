'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BookA, ChevronDown, Flame, Lightbulb, Settings, TrendingUp } from 'lucide-react'
import Link from 'next/link'
import { useUser } from '@/hooks/use-user'
import { WeekLegend, WeekProgress } from '@/components/week-progress'
import { useT } from '@/hooks/use-t'
import { getLearningLanguage } from '@/lib/languages'
import { plural } from '@/lib/format'
import { useShownLevel, useStreak } from '@/hooks/use-home-extras'
import { Skeleton } from '@/components/ui/skeleton'
import { ActivityArchive } from '@/components/activity-archive'
import { TodayPlan } from '@/components/today-plan'
import { WeeklyReportCard } from '@/components/weekly-report'
import { FocusCard } from '@/components/focus-card'
import { useSupportUnread } from '@/hooks/use-support-unread'
import { CampaignPopup } from '@/components/campaign-popup'
import { WeekGoalPrompt, useWeekGoalDue } from '@/components/week-goal-prompt'
import { PersonaPrompt, usePersonaDue } from '@/components/persona-prompt'

export default function Home() {
  const router = useRouter()
  const { user, profile, interfaceLang: lang, learningLang, level, weekActivity, isLoading, error, refetch } = useUser()
  const { t, locale } = useT()
  const shownLevel = useShownLevel()
  const supportUnread = useSupportUnread()
  const streak = useStreak()
  const [tip, setTip] = useState<string | null>(null)
  // One question window per visit, decided once (answering it changes the profile):
  // the week's goal, else "a little about you" (once ever), else the admins' offer
  const weekGoalDue = useWeekGoalDue()
  const personaDue = usePersonaDue()
  const [popup, setPopup] = useState<'week' | 'persona' | 'done' | 'none' | null>(null)
  if (popup === null && weekGoalDue !== null && personaDue !== null) {
    setPopup(weekGoalDue ? 'week' : personaDue ? 'persona' : 'none')
  }

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/login')
    }
  }, [isLoading, user, router])

  // User data is shared across pages; refresh stats quietly when returning home
  useEffect(() => {
    if (!isLoading) refetch({ silent: true })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!user) return
    fetch(`/api/tips?language=${learningLang}&level=${level}&interface_lang=${lang}`)
      .then(r => r.json())
      .then((d: { tip?: string | null }) => { if (d.tip) setTip(d.tip) })
      .catch(() => {})
  }, [user, lang, learningLang, level])

  if (isLoading) return <HomeSkeletons />
  if (!user) return null
  if (error) return <ErrorState message={error} />
  if (!profile) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <p className="text-muted-foreground">{t.home.finishProfileSetup}</p>
      </div>
    )
  }

  const language = getLearningLanguage(learningLang)

  return (
    <div className="mx-auto max-w-lg space-y-3 px-4 pb-6">
      {/* First visit of the week: "what shall we work on?" (after last week's report) */}
      {popup === 'week' && <WeekGoalPrompt onDone={() => setPopup('done')} />}

      {/* Gender and age, asked once to those the level test did not ask */}
      {popup === 'persona' && <PersonaPrompt onDone={() => setPopup('done')} />}

      {/* The admins' offer, when one is due (at most one a day); not on top of the week's question */}
      {popup === 'none' && <CampaignPopup />}

      {/* Top bar: language and level are one control */}
      <header className="flex items-center justify-between pt-3.5 pb-1">
        <Link
          href="/settings"
          aria-label={t.home.switchLanguage}
          className="flex h-11 items-center gap-2.5 rounded-full border border-border bg-card pl-2.5 pr-3.5 transition-colors hover:bg-accent"
        >
          <span className="text-xl leading-none" aria-hidden="true">{language.flag}</span>
          <span className="text-[15px] font-semibold">{language.name[lang]}</span>
          <span className="rounded-md bg-primary/12 px-1.5 py-0.5 text-[13px] font-semibold text-primary">{shownLevel}</span>
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </Link>
        <Link
          href="/settings"
          aria-label={t.settings.title}
          className="relative flex h-11 w-11 items-center justify-center rounded-xl transition-colors hover:bg-accent"
        >
          <Settings className="h-[22px] w-[22px]" />
          {/* Support answered */}
          {supportUnread && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full border-2 border-background bg-primary" aria-hidden="true" />}
        </Link>
      </header>

      <TodayPlan />

      {/* Week */}
      <section className="space-y-3 rounded-2xl border border-border bg-card px-3 pt-4 pb-2 sm:px-4">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[17px] font-semibold">{t.home.week}</h2>
          {streak >= 2 && (
            <span className="flex items-center gap-1.5 text-sm font-semibold text-primary">
              <Flame className="h-4 w-4" /> {plural(locale, streak, t.home.streak)}
            </span>
          )}
        </div>
        <WeekProgress activity={weekActivity} />
        <div className="flex items-center justify-between gap-2 px-1">
          <WeekLegend />
          <ActivityArchive userId={profile.id} label={t.home.pastWeeks} />
        </div>
      </section>

      <FocusCard />

      <WeeklyReportCard />

      {/* Useful */}
      <div className="grid grid-cols-2 gap-3">
        {language.hasAlphabet && (
          <Tile href="/alphabet" icon={<BookA className="h-[22px] w-[22px]" />} title={t.home.alphabetTitle} hint={t.home.alphabetSubtitle} />
        )}
        <Tile
          href="/level-test"
          icon={<TrendingUp className="h-[22px] w-[22px]" />}
          title={t.home.levelTest}
          hint={t.home.levelTestNow(shownLevel)}
        />
      </div>

      {/* Tip of the day: quiet */}
      {tip && (
        <p className="flex gap-2.5 px-1 pt-1 text-[13px] leading-relaxed text-muted-foreground">
          <Lightbulb className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
          <span><b className="font-semibold text-foreground">{t.home.tipOfDay}</b> {tip}</span>
        </p>
      )}

    </div>
  )
}

function Tile({ href, icon, title, hint }: { href: string; icon: React.ReactNode; title: string; hint: string }) {
  return (
    <Link
      href={href}
      className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-3.5 transition-colors hover:bg-accent active:scale-[0.99]"
    >
      <span className="text-primary">{icon}</span>
      <span className="text-[15px] font-semibold">{title}</span>
      <span className="text-[13px] text-muted-foreground">{hint}</span>
    </Link>
  )
}

// ─────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────

function HomeSkeletons() {
  return (
    <div className="mx-auto max-w-lg space-y-3 px-4 pb-6 pt-3.5">
      <div className="flex items-center justify-between">
        <Skeleton className="h-11 w-48 rounded-full" />
        <Skeleton className="h-11 w-11 rounded-xl" />
      </div>
      <Skeleton className="h-72 rounded-2xl" />
      <Skeleton className="h-36 rounded-2xl" />
      <Skeleton className="h-40 rounded-2xl" />
    </div>
  )
}

function ErrorState({ message }: { message: string }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      <p className="text-muted-foreground text-sm">{message}</p>
    </div>
  )
}
