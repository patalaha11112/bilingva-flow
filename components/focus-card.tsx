'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useUser } from '@/hooks/use-user'
import { useT } from '@/hooks/use-t'
import { cacheGet, cacheKey, cacheSet } from '@/lib/client-cache'
import { getCurrentFocus, type CurrentFocus, type FocusArea } from '@/lib/focus'

type Focus = CurrentFocus | null

/** What the user works on now: from the level test, then from each weekly review */
export function FocusCard() {
  const { user, learningLang } = useUser()
  const { t } = useT()
  const supabase = useRef(createClient()).current
  const key = cacheKey(user?.id, 'focus', learningLang)
  const [focus, setFocus] = useState<Focus | undefined>(() => cacheGet<Focus>(key))

  useEffect(() => {
    if (!user) return
    getCurrentFocus(supabase, user.id, learningLang).then((next) => {
      cacheSet(key, next)
      setFocus(next)
    })
  }, [user, learningLang, supabase, key])

  if (!focus) return null
  const ui = t.home.focus

  return (
    <section className="rounded-2xl border border-border bg-card p-5 space-y-3">
      <div>
        <h2 className="text-[17px] font-semibold">{ui.title}</h2>
        <p className="text-[13px] text-muted-foreground">{focus.source === 'test' ? ui.fromTest : ui.fromReport} · {ui.hint.toLowerCase()}</p>
      </div>
      <ul>
        {focus.areas.map((a) => {
          const { wrong, right } = splitExample(a)
          return (
            <li key={a.title} className="space-y-1.5 border-t border-border/60 py-3 last:pb-0">
              <p className="text-[15px] font-semibold">{a.title}</p>
              {wrong && (
                <p className="flex items-start gap-2 text-sm text-muted-foreground">
                  <X className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-red-600 dark:text-red-400" strokeWidth={2.6} />
                  <span className="line-through decoration-red-600/70">{wrong}</span>
                </p>
              )}
              {right && (
                <p className="flex items-start gap-2 text-sm font-medium">
                  <Check className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-green-700 dark:text-green-400" strokeWidth={2.8} />
                  <span>{right}</span>
                </p>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** The wrong and the right form: from `mistake`, or from an older "wrong → right" example */
function splitExample(area: FocusArea): { wrong: string | null; right: string } {
  if (area.mistake?.trim()) return { wrong: area.mistake.trim(), right: area.example.trim() }
  const parts = area.example.split(/\s*(?:→|->)\s*/)
  if (parts.length === 2 && parts[0] && parts[1]) return { wrong: parts[0].trim(), right: parts[1].trim() }
  return { wrong: null, right: area.example.trim() }
}
