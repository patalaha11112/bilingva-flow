'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { MessageCircle } from 'lucide-react'
import { useT } from '@/hooks/use-t'
import { useUser } from '@/hooks/use-user'
import { PageHeader } from '@/components/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { ChatInput, ChatMessages } from '@/components/support-chat'
import type { SupportMessage } from '@/types/support'

/** The learner's conversation with the team: write, and read the answers here */
export default function SupportPage() {
  const { t, locale } = useT()
  const router = useRouter()
  const { user, isLoading } = useUser()
  const [messages, setMessages] = useState<SupportMessage[] | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const ui = t.support

  useEffect(() => {
    if (isLoading) return
    if (!user) { router.push('/login'); return }
    fetch('/api/support')
      .then(async (res) => setMessages(res.ok ? ((await res.json()) as { messages: SupportMessage[] }).messages : []))
      .catch(() => setMessages([]))
  }, [isLoading, user, router])

  const send = async () => {
    if (!text.trim()) return
    setBusy(true)
    setError('')
    const res = await fetch('/api/support', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: text }),
    }).catch(() => null)
    setBusy(false)
    if (res?.ok) {
      const { message } = await res.json() as { message: SupportMessage }
      setMessages((m) => [...(m ?? []), message])
      setText('')
    } else {
      setError(res?.status === 429 ? ui.limit : ui.error)
    }
  }

  const date = (iso: string) => new Date(iso).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

  return (
    <>
      <PageHeader title={ui.title} back fallbackHref="/settings" />
      <div className="mx-auto max-w-lg space-y-4 px-4 pt-2 pb-40">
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
          {error && <p className="text-[13px] text-red-600 dark:text-red-400">{error}</p>}
          <ChatInput value={text} onChange={setText} onSend={send} placeholder={ui.placeholder} sendLabel={ui.send} busy={busy} />
        </div>
      </div>
    </>
  )
}
