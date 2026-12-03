'use client'

import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { ArrowLeft, Bug, FileText, LayoutDashboard, Megaphone, MessageCircle, Newspaper, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useT } from '@/hooks/use-t'
import { useUser } from '@/hooks/use-user'
import { createClient } from '@/lib/supabase/client'
import { ToastBanner } from '@/components/toast-banner'
import { useSupportLive } from '@/components/support-live'

// ============================================
// Admin panel frame: a sidebar on desktop, tabs on top on a phone. Shows the
// pages only to admins (the API checks again on every request).
// ============================================

/** `supportEvent` changes on every new support message (live), with whose conversation it is */
type SupportEvent = { n: number; userId: string | null }
type Ctx = { supportUnread: number; refreshUnread: () => void; supportEvent: SupportEvent }
const AdminCtx = createContext<Ctx>({ supportUnread: 0, refreshUnread: () => {}, supportEvent: { n: 0, userId: null } })
export const useAdmin = () => useContext(AdminCtx)

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { t } = useT()
  const { user, isLoading } = useUser()
  const pathname = usePathname()
  const [access, setAccess] = useState<'loading' | 'ok' | 'forbidden'>('loading')
  const [supportUnread, setSupportUnread] = useState(0)
  const [errorsOpen, setErrorsOpen] = useState(0)
  const [supportEvent, setSupportEvent] = useState<SupportEvent>({ n: 0, userId: null })
  const [toast, setToast] = useState<{ userId: string; email: string; text: string } | null>(null)
  const router = useRouter()
  const closeToast = useCallback(() => setToast(null), [])
  const ui = t.admin

  const refreshUnread = useCallback(() => {
    fetch('/api/admin/me')
      .then(async (res) => {
        if (!res.ok) return setAccess('forbidden')
        const me = (await res.json()) as { supportUnread: number; errorsOpen?: number }
        setSupportUnread(me.supportUnread)
        setErrorsOpen(me.errorsOpen ?? 0)
        setAccess('ok')
      })
      .catch(() => setAccess('forbidden'))
  }, [])

  useEffect(() => {
    if (!isLoading && user) refreshUnread()
  }, [isLoading, user, refreshUnread])

  // While the panel is open, learners see "support is online"
  const { setAdminPresence } = useSupportLive()
  useEffect(() => {
    if (access !== 'ok') return
    setAdminPresence(true)
    return () => setAdminPresence(false)
  }, [access, setAdminPresence])

  // Every new support message, live (admins may read all of them: is_app_admin policy)
  useEffect(() => {
    if (access !== 'ok') return
    const supabase = createClient()
    const channel = supabase
      .channel('admin-support')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'support_messages' }, (payload) => {
        const row = payload.new as { user_id: string; author: 'user' | 'admin'; body: string }
        setSupportEvent((e) => ({ n: e.n + 1, userId: row.user_id }))
        if (row.author !== 'user') return
        const viewing = location.pathname === '/admin/support' && new URLSearchParams(location.search).get('u') === row.user_id
        fetch(`/api/admin/me?who=${row.user_id}`)
          .then((res) => (res.ok ? res.json() : null))
          .then((d: { supportUnread: number; email: string | null } | null) => {
            if (!d) return
            setSupportUnread(d.supportUnread)
            if (!viewing) setToast({ userId: row.user_id, email: d.email ?? '', text: row.body })
          })
          .catch(() => {})
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [access])

  const nav = [
    { href: '/admin', label: ui.nav.overview, icon: LayoutDashboard, active: pathname === '/admin' },
    { href: '/admin/users', label: ui.nav.users, icon: Users, active: pathname.startsWith('/admin/users') },
    { href: '/admin/support', label: ui.nav.support, icon: MessageCircle, active: pathname.startsWith('/admin/support'), badge: supportUnread },
    { href: '/admin/campaigns', label: ui.nav.campaigns, icon: Megaphone, active: pathname.startsWith('/admin/campaigns') },
    { href: '/admin/pages', label: ui.nav.pages, icon: FileText, active: pathname.startsWith('/admin/pages') },
    { href: '/admin/posts', label: ui.nav.posts, icon: Newspaper, active: pathname.startsWith('/admin/posts') },
    { href: '/admin/errors', label: ui.nav.errors, icon: Bug, active: pathname.startsWith('/admin/errors'), badge: errorsOpen },
  ]

  const shown = !isLoading && !user ? 'forbidden' : access
  if (shown !== 'ok') {
    return (
      <p className="py-24 text-center text-sm text-muted-foreground">
        {shown === 'loading' ? '' : ui.forbidden}
      </p>
    )
  }

  return (
    <AdminCtx.Provider value={{ supportUnread, refreshUnread, supportEvent }}>
      {toast && (
        <ToastBanner
          title={ui.inbox.newMessage(toast.email)}
          text={toast.text || undefined}
          action={ui.inbox.openThread}
          closeLabel={t.support.close}
          onAction={() => { router.push(`/admin/support?u=${toast.userId}`); setToast(null) }}
          onClose={closeToast}
        />
      )}
      <div className="min-h-screen">
        {/* Desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-border bg-card px-3 py-5 lg:flex">
          <div className="flex items-center gap-2.5 px-3 pb-6">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">B</span>
            <span className="text-[15px] font-semibold leading-tight">{ui.nav.brand}</span>
          </div>
          <nav className="space-y-1">
            {nav.map(({ href, label, icon: Icon, active, badge }) => (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-10 items-center gap-3 rounded-xl px-3 text-[15px] transition-colors',
                  active ? 'bg-primary/10 font-semibold text-primary' : 'text-foreground/80 hover:bg-accent'
                )}
              >
                <Icon className="h-[18px] w-[18px]" />
                <span className="flex-1">{label}</span>
                {!!badge && <span className="rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">{badge}</span>}
              </Link>
            ))}
          </nav>
          <Link href="/" className="mt-auto flex h-10 items-center gap-3 rounded-xl px-3 text-sm text-muted-foreground hover:bg-accent">
            <ArrowLeft className="h-4 w-4" /> {ui.nav.backToApp}
          </Link>
        </aside>

        <div className="lg:pl-60">
          {/* Phone: title and tabs */}
          <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur lg:hidden">
            <div className="flex h-12 items-center gap-2 px-4">
              <Link href="/" aria-label={ui.nav.backToApp} className="-ml-1 rounded-lg p-1 text-muted-foreground"><ArrowLeft className="h-5 w-5" /></Link>
              <span className="text-[15px] font-semibold">{ui.nav.brand}</span>
            </div>
            <nav className="flex overflow-x-auto px-1 [scrollbar-width:none]">
              {nav.map(({ href, label, active, badge }) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex h-10 flex-shrink-0 items-center justify-center gap-1 whitespace-nowrap border-b-2 px-3 text-[13px]',
                    active ? 'border-primary font-semibold text-primary' : 'border-transparent text-muted-foreground'
                  )}
                >
                  {label}
                  {!!badge && <span className="rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">{badge}</span>}
                </Link>
              ))}
            </nav>
          </header>

          <div className="mx-auto max-w-6xl px-4 py-5 lg:px-8 lg:py-8">{children}</div>
        </div>
      </div>
    </AdminCtx.Provider>
  )
}

/** A page title inside the admin panel */
export function AdminTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex items-center justify-between gap-3">
      <h1 className="text-2xl font-bold tracking-tight lg:text-[28px]">{children}</h1>
      {action}
    </div>
  )
}

/** Dates in the admin panel: "3 Dec" or "3 Dec, 14:05" */
export function useAdminDate() {
  const { locale } = useT()
  return (iso: string | null | undefined, time = false) => {
    if (!iso) return '—'
    const d = iso.length === 10 ? new Date(`${iso}T12:00:00`) : new Date(iso)
    return d.toLocaleString(locale, time
      ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }
      : { day: 'numeric', month: 'short' })
  }
}
