'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useUser } from '@/hooks/use-user'
import { cacheGet, cacheKey, cacheSet } from '@/lib/client-cache'
import { DAILY_GOALS } from '@/lib/daily-goals'
import { toDateString } from '@/lib/format'

/**
 * The level to show: the level test's sublevel ("A2+") while it matches the
 * chosen level, otherwise the chosen level itself ("A2").
 */
export function useShownLevel(): string {
  const { user, learningLang, level } = useUser()
  const supabase = useRef(createClient()).current
  const key = cacheKey(user?.id, 'sublevel', learningLang)
  const [sublevel, setSublevel] = useState<string | null | undefined>(() => cacheGet(key))

  useEffect(() => {
    if (!user) return
    supabase
      .from('placement_results')
      .select('result')
      .eq('user_id', user.id)
      .eq('language', learningLang)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        const next = ((data?.result as { sublevel?: string } | null)?.sublevel) ?? null
        cacheSet(key, next)
        setSublevel(next)
      })
  }, [user, learningLang, supabase, key])

  if (sublevel && sublevel.replace(/[+-]$/, '') === level) return sublevel.replace('-', '−')
  return level
}

/** Days checked back for the streak */
const STREAK_LOOKBACK = 60

/**
 * Days in a row with at least one task of the daily path done. Today counts
 * once something is done; until then the streak runs up to yesterday.
 */
export function useStreak(): number {
  const { user, learningLang, today } = useUser()
  const supabase = useRef(createClient()).current
  const activeToday = today.sentencesViewed >= DAILY_GOALS.sentencesViewed || today.backTranslation || today.essay
  const key = cacheKey(user?.id, 'streak', learningLang, activeToday ? 1 : 0)
  const [streak, setStreak] = useState<number>(() => cacheGet<number>(key) ?? 0)

  useEffect(() => {
    if (!user) return
    const from = new Date()
    from.setDate(from.getDate() - STREAK_LOOKBACK)
    supabase
      .from('user_daily_activity')
      .select('date, sentences_done, back_translation_done, essay_done')
      .eq('user_id', user.id)
      .eq('language', learningLang)
      .gte('date', toDateString(from))
      .then(({ data }) => {
        const active = new Set(
          (data ?? [])
            .filter((d) => (d.sentences_done ?? 0) >= DAILY_GOALS.sentencesViewed || d.back_translation_done || d.essay_done)
            .map((d) => d.date as string)
        )
        const day = new Date()
        if (!active.has(toDateString(day))) day.setDate(day.getDate() - 1)
        let n = 0
        while (active.has(toDateString(day))) {
          n++
          day.setDate(day.getDate() - 1)
        }
        cacheSet(key, n)
        setStreak(n)
      })
  }, [user, learningLang, supabase, key])

  return streak
}
