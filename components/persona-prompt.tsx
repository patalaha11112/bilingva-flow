'use client'

import { useEffect, useRef, useState } from 'react'
import { UserRound } from 'lucide-react'
import { useUser } from '@/hooks/use-user'
import { useT } from '@/hooks/use-t'
import { Button } from '@/components/ui/button'
import { PersonaFields, personaFrom, type Persona } from '@/components/persona-fields'

// ============================================
// "A little about you": gender and birth year/month, asked once on the home
// page of those who have not been asked yet (the level test asks it next to
// the essay). Remembered in user_profiles.persona_asked_at as soon as shown.
// ============================================

/** Whether the question is still to be asked (null while the profile loads) */
export function usePersonaDue(): boolean | null {
  const { profile, isLoading } = useUser()
  if (isLoading || !profile) return null
  // Before migration 20261207170000 it could not be remembered: never ask
  if (!('persona_asked_at' in profile)) return false
  return !profile.persona_asked_at && !profile.gender && !profile.birth_year
}

export function PersonaPrompt({ onDone }: { onDone: () => void }) {
  const { profile, updateProfile } = useUser()
  const { t } = useT()
  const ui = t.settings.persona
  const [value, setValue] = useState<Persona>(personaFrom(profile))
  const [saving, setSaving] = useState(false)
  const marked = useRef(false)

  // Asked once: remembered as soon as it is shown, whatever the answer
  useEffect(() => {
    if (marked.current) return
    marked.current = true
    updateProfile({ persona_asked_at: new Date().toISOString() })
  }, [updateProfile])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onDone() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onDone])

  async function save() {
    setSaving(true)
    await updateProfile(value)
    setSaving(false)
    onDone()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onDone}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="persona-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-lg space-y-4 overflow-y-auto rounded-t-3xl bg-card p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-3xl"
      >
        <div className="flex items-center gap-3.5">
          <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-primary/12">
            <UserRound className="h-6 w-6 text-primary" />
          </span>
          <h2 id="persona-title" className="text-lg font-bold leading-snug">{ui.askTitle}</h2>
        </div>
        <p className="text-[14px] leading-relaxed text-muted-foreground">{ui.askHint}</p>
        <PersonaFields value={value} onChange={(update) => setValue((v) => ({ ...v, ...update }))} />
        <div className="space-y-2 pt-1">
          <Button className="h-12 w-full text-base font-semibold" disabled={saving} onClick={save}>{ui.save}</Button>
          <Button variant="ghost" className="h-11 w-full text-[15px]" disabled={saving} onClick={onDone}>{ui.skip}</Button>
        </div>
      </div>
    </div>
  )
}
