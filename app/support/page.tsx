'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { MessageCircle } from 'lucide-react'
import { useT } from '@/hooks/use-t'
import { useUser } from '@/hooks/use-user'
import { PageHeader } from '@/components/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { ChatComposer, ChatMessages } from '@/components/support-chat'
import { useSupportLive } from '@/components/support-live'
import type { SupportMessage } from '@/types/support'

/** The learner's conversation with the team: write (with screenshots), answers appear live */
export default function SupportPage() {
  const { t, locale } = useT()
  const router = useRouter()
  const { user, isLoading } = useUser()
  const { version, markRead, supportOnline } = useSupportLive()
  const [messages, setMessages] = useState<SupportMessage[] | null>(null)
  const [limit, setLimit] = useState(false)
  const ui = t.support

  const load = useCallback(() => {
    fetch('/api/support')
      .then(async (res) => setMessages(res.ok ? ((await res.json()) as { messages: SupportMessage[] }).messages : []))
      .catch(() => setMessages((m) => m ?? []))
    markRead()
  }, [markRead])

  useEffect(() => {
    if (isLoading) return
    if (!user) { router.push('/login'); return }
    load()
  }, [isLoading, user, router, load, version])

  const send = async (body: string, attachments: string[]) => {
    const res = await fetch('/api/support', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body, attachments }),
    }).catch(() => null)
    setLimit(res?.status === 429)
    if (!res?.ok) return false
    setMessages(((await res.json()) as { messages: SupportMessage[] }).messages)
    return true
  }

  const date = (iso: string) => new Date(iso).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

  return (
    <>
      <PageHeader title={ui.title} back fallbackHref="/settings" />
      <div className="mx-auto max-w-lg space-y-4 px-4 pt-2 pb-48">
        <p className="flex items-center gap-2 px-1 text-[13px] text-muted-foreground" aria-live="polite">
          <span className={supportOnline ? 'h-2.5 w-2.5 rounded-full bg-green-500' : 'h-2.5 w-2.5 rounded-full bg-muted-foreground/40'} aria-hidden="true" />
          {supportOnline ? ui.online : ui.offline}
        </p>
        <div className="flex gap-3 rounded-2xl bg-primary/[0.06] px-4 py-3.5">
          <MessageCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" />
          <p className="text-sm leading-relaxed">{ui.intro}</p>
        </div>
        {messages === null
          ? <Skeleton className="h-32 rounded-2xl" />
          : <ChatMessages messages={messages} mine="user" labels={{ mine: ui.you, theirs: ui.team }} formatDate={date} />}
      </div>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <div className="mx-auto max-w-lg space-y-1.5 px-4">
          {limit && <p className="text-[13px] text-red-600 dark:text-red-400">{ui.limit}</p>}
          <ChatComposer uploadUrl="/api/support/upload" send={send} placeholder={ui.placeholder} />
        </div>
      </div>
    </>
  )
}
