'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useUser } from '@/hooks/use-user'
import { useT } from '@/hooks/use-t'
import { ToastBanner } from '@/components/toast-banner'

// ============================================
// The learner's side of support, live: whether the team's answer is unread,
// a notice when it arrives (or is waiting on opening the app) anywhere but
// the chat, and a version number the chat page reloads on.
// ============================================

type Ctx = {
  unread: boolean
  version: number
  markRead: () => void
  /** Someone from the team has the admin panel open */
  supportOnline: boolean
  /** Learners with the app open right now (for the admin panel) */
  onlineUsers: Set<string>
  /** The admin panel says "I'm here as support" while it is open */
  setAdminPresence: (on: boolean) => void
}
const SupportCtx = createContext<Ctx>({
  unread: false, version: 0, markRead: () => {}, supportOnline: false, onlineUsers: new Set(), setAdminPresence: () => {},
})

type Presence = { user_id: string; role: 'user' | 'admin' }
// One presence channel for everyone signed in: only ids and roles, no names or emails
const PRESENCE = 'support-presence'
export const useSupportLive = () => useContext(SupportCtx)

export function SupportLive({ children }: { children: React.ReactNode }) {
  const { user } = useUser()
  const { t } = useT()
  const pathname = usePathname()
  const router = useRouter()
  const [unread, setUnread] = useState(false)
  const [version, setVersion] = useState(0)
  const [toast, setToast] = useState<string | null>(null)
  const announced = useRef(false)
  const [supportOnline, setSupportOnline] = useState(false)
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set())
  const [adminPanel, setAdminPanel] = useState(false)
  const role = useRef<Presence['role']>('user')
  const presence = useRef<ReturnType<ReturnType<typeof createClient>['channel']> | null>(null)
  const where = useRef(pathname)
  useEffect(() => { where.current = pathname }, [pathname])

  // Not on the chat, and not in the admin panel (it has its own notices)
  const elsewhere = () => !where.current.startsWith('/support') && !where.current.startsWith('/admin')

  useEffect(() => {
    if (!user) return
    const supabase = createClient()
    supabase.from('support_threads').select('unread_user').eq('user_id', user.id).maybeSingle()
      .then(({ data }) => {
        if (!data?.unread_user) return
        setUnread(true)
        // An answer waiting since last time: say so once per visit
        if (!announced.current && elsewhere()) {
          announced.current = true
          setToast('')
        }
      })

    const channel = supabase
      .channel(`support-${user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'support_messages', filter: `user_id=eq.${user.id}` },
        (payload) => {
          const row = payload.new as { author: 'user' | 'admin'; body: string }
          setVersion((v) => v + 1)
          if (row.author !== 'admin') return
          if (elsewhere()) {
            setUnread(true)
            setToast(row.body)
          }
        })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [user])

  // Who is here: learners anywhere in the app, the team while in the admin panel
  useEffect(() => {
    if (!user) return
    const supabase = createClient()
    const channel = supabase.channel(PRESENCE, { config: { presence: { key: user.id } } })
    channel
      .on('presence', { event: 'sync' }, () => {
        const all = Object.values(channel.presenceState<Presence>()).flat()
        setSupportOnline(all.some((p) => p.role === 'admin' && p.user_id !== user.id))
        setOnlineUsers(new Set(all.filter((p) => p.role === 'user').map((p) => p.user_id)))
      })
      .subscribe((status) => {
        // The admin panel may have opened before the channel was ready
        if (status === 'SUBSCRIBED') channel.track({ user_id: user.id, role: role.current } satisfies Presence)
      })
    presence.current = channel
    return () => { presence.current = null; supabase.removeChannel(channel) }
  }, [user])

  useEffect(() => {
    role.current = adminPanel ? 'admin' : 'user'
    if (!user) return
    presence.current?.track({ user_id: user.id, role: role.current } satisfies Presence)
  }, [adminPanel, user])

  const setAdminPresence = useCallback((on: boolean) => setAdminPanel(on), [])
  const markRead = useCallback(() => setUnread(false), [])
  const close = useCallback(() => setToast(null), [])

  return (
    <SupportCtx.Provider value={{ unread, version, markRead, supportOnline, onlineUsers, setAdminPresence }}>
      {children}
      {toast !== null && (
        <ToastBanner
          title={t.support.toastTitle}
          text={toast || undefined}
          action={t.support.openChat}
          closeLabel={t.support.close}
          onAction={() => { setToast(null); router.push('/support') }}
          onClose={close}
        />
      )}
    </SupportCtx.Provider>
  )
}
