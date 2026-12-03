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

type Ctx = { unread: boolean; version: number; markRead: () => void }
const SupportCtx = createContext<Ctx>({ unread: false, version: 0, markRead: () => {} })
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

  const markRead = useCallback(() => setUnread(false), [])
  const close = useCallback(() => setToast(null), [])

  return (
    <SupportCtx.Provider value={{ unread, version, markRead }}>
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
