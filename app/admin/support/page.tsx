'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useT } from '@/hooks/use-t'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminTitle, useAdmin, useAdminDate } from '@/components/admin/shell'
import { ChatComposer, ChatMessages } from '@/components/support-chat'
import { useSupportLive } from '@/components/support-live'
import { SUPPORT_TAGS, type SupportMessage, type SupportTag, type SupportThreadSummary } from '@/types/support'

/** Support inbox: conversations on the left, the open one on the right (one at a time on a phone) */
export default function AdminSupportPage() {
  return <Suspense><Inbox /></Suspense>
}

function Inbox() {
  const { t } = useT()
  const router = useRouter()
  const selected = useSearchParams().get('u')
  const [threads, setThreads] = useState<SupportThreadSummary[] | null>(null)
  const { supportEvent } = useAdmin()
  const ui = t.admin.inbox

  const load = useCallback(() => {
    fetch('/api/admin/support')
      .then(async (res) => setThreads(res.ok ? ((await res.json()) as { threads: SupportThreadSummary[] }).threads : []))
      .catch(() => setThreads([]))
  }, [])
  // Again on every new message (live)
  useEffect(load, [load, supportEvent.n])

  const open = (id: string) => router.push(`/admin/support?u=${id}`)

  return (
    <>
      <AdminTitle>{ui.title}</AdminTitle>
      <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-6">
        <div className={cn(selected && 'hidden lg:block')}>
          {threads === null && <Skeleton className="h-64 rounded-2xl" />}
          {threads?.length === 0 && <p className="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">{ui.empty}</p>}
          {!!threads?.length && <ThreadList threads={threads} selected={selected} onOpen={open} />}
        </div>
        <div className={cn(!selected && 'hidden lg:block')}>
          {selected
            ? <Thread key={selected} userId={selected} email={threads?.find((x) => x.user_id === selected)?.email ?? ''} onChange={load} />
            : <p className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">{ui.pick}</p>}
        </div>
      </div>
    </>
  )
}

function ThreadList({ threads, selected, onOpen }: { threads: SupportThreadSummary[]; selected: string | null; onOpen: (id: string) => void }) {
  const { t } = useT()
  const date = useAdminDate()
  const { onlineUsers } = useSupportLive()
  const ui = t.admin.inbox
  return (
    <ul className="overflow-hidden rounded-2xl border border-border bg-card">
      {threads.map((th) => (
        <li key={th.user_id}>
          <button
            onClick={() => onOpen(th.user_id)}
            className={cn('w-full space-y-1 border-b border-border/60 px-4 py-3 text-left transition-colors last:border-0 hover:bg-accent/50',
              selected === th.user_id && 'bg-primary/[0.07]')}
          >
            <div className="flex items-center gap-2">
              {onlineUsers.has(th.user_id) && <span className="h-2 w-2 flex-shrink-0 rounded-full bg-green-500" title={ui.online} />}
              <span className={cn('min-w-0 flex-1 truncate text-sm', th.unread_admin && 'font-semibold')}>{th.email}</span>
              <span className="text-[11px] text-muted-foreground">{date(th.last_message_at)}</span>
              {th.unread_count > 0 && (
                <span className="min-w-5 rounded-full bg-primary px-1.5 text-center text-[11px] font-semibold text-primary-foreground">{th.unread_count}</span>
              )}
            </div>
            <p className="truncate text-[13px] text-muted-foreground">{th.preview_author === 'admin' ? `${ui.team}: ` : ''}{th.preview}</p>
            <div className="flex gap-1.5 text-[11px]">
              <span className={cn('rounded-full px-1.5', th.status === 'open' ? 'bg-primary/12 text-primary' : 'bg-muted text-muted-foreground')}>
                {th.status === 'open' ? ui.open : ui.closed}
              </span>
              {th.tag && <span className="rounded-full bg-muted px-1.5 text-muted-foreground">{ui.tags[th.tag]}</span>}
            </div>
          </button>
        </li>
      ))}
    </ul>
  )
}

function Thread({ userId, email, onChange }: { userId: string; email: string; onChange: () => void }) {
  const { t } = useT()
  const date = useAdminDate()
  const { refreshUnread, supportEvent } = useAdmin()
  const ui = t.admin.inbox
  const [data, setData] = useState<{ messages: SupportMessage[]; status: 'open' | 'closed'; tag: SupportTag | null; lastSeenAt: string | null } | null>(null)
  const online = useSupportLive().onlineUsers.has(userId)
  // A new message in this conversation (live): load it, which also marks it read
  const live = supportEvent.userId === userId ? supportEvent.n : 0

  useEffect(() => {
    fetch(`/api/admin/support/${userId}`)
      .then(async (res) => {
        if (!res.ok) return
        setData(await res.json())
        // Opened: no longer unread
        onChange()
        refreshUnread()
      })
      .catch(() => {})
  }, [userId, live]) // eslint-disable-line react-hooks/exhaustive-deps

  const patch = async (change: { status?: 'open' | 'closed'; tag?: SupportTag | null }) => {
    if (!data) return
    setData({ ...data, ...change })
    await fetch(`/api/admin/support/${userId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(change) }).catch(() => {})
    onChange()
  }

  const send = async (body: string, attachments: string[]) => {
    const res = await fetch(`/api/admin/support/${userId}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body, attachments }),
    }).catch(() => null)
    if (!res?.ok) return false
    const { messages } = await res.json() as { messages: SupportMessage[] }
    setData((d) => d && { ...d, messages })
    onChange()
    return true
  }

  if (!data) return <Skeleton className="h-96 rounded-2xl" />

  return (
    <section className="flex flex-col rounded-2xl border border-border bg-card">
      <header className="space-y-2.5 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <Link href="/admin/support" className="-ml-1 rounded-lg p-1 text-muted-foreground lg:hidden" aria-label={ui.list}><ChevronLeft className="h-5 w-5" /></Link>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{email}</p>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className={cn('h-2 w-2 rounded-full', online ? 'bg-green-500' : 'bg-muted-foreground/40')} aria-hidden="true" />
              {online ? ui.online : data.lastSeenAt ? ui.lastSeen(date(data.lastSeenAt, true)) : ui.offline}
            </p>
          </div>
          <Link href={`/admin/users/${userId}`} className="text-sm font-medium text-primary">{ui.profile}</Link>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => patch({ status: data.status === 'open' ? 'closed' : 'open' })}
            className="rounded-full border border-border px-2.5 py-1 text-xs font-medium hover:bg-accent"
          >
            {data.status === 'open' ? ui.close : ui.reopen}
          </button>
          <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />
          {SUPPORT_TAGS.map((tag) => (
            <button
              key={tag}
              onClick={() => patch({ tag: data.tag === tag ? null : tag })}
              aria-pressed={data.tag === tag}
              className={cn('rounded-full border px-2.5 py-1 text-xs',
                data.tag === tag ? 'border-primary bg-primary/10 font-semibold text-primary' : 'border-border text-muted-foreground hover:bg-accent')}
            >
              {ui.tags[tag]}
            </button>
          ))}
        </div>
      </header>
      <div className="max-h-[60vh] min-h-48 overflow-y-auto px-4 py-4">
        <ChatMessages
          messages={data.messages}
          mine="admin"
          labels={{ mine: ui.team, theirs: ui.learner }}
          formatDate={(iso) => date(iso, true)}
        />
      </div>
      <div className="border-t border-border p-3">
        <ChatComposer uploadUrl={`/api/admin/support/${userId}/upload`} send={send} placeholder={ui.replyPlaceholder} />
      </div>
    </section>
  )
}
