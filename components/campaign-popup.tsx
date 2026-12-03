'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Gift } from 'lucide-react'
import { useT } from '@/hooks/use-t'
import { useUser } from '@/hooks/use-user'
import { Button } from '@/components/ui/button'
import type { CampaignOffer } from '@/types/campaign'

/** An invite link: whoever comes through it gets the source "invite" (and who invited them) */
export function inviteLink(userId: string) {
  return `${location.origin}/?utm_source=invite&utm_medium=friend&utm_campaign=${userId}`
}

/** On the home page: the admins' offer for this learner, if one is due (the server decides and logs it) */
export function CampaignPopup({ preview, onClose }: { preview?: CampaignOffer; onClose?: () => void } = {}) {
  const { t } = useT()
  const { user } = useUser()
  const router = useRouter()
  const [fetched, setOffer] = useState<CampaignOffer | null>(null)
  // The editor's preview follows the form on every keystroke, so it is never copied into state
  const offer = preview ?? fetched
  const [note, setNote] = useState('')
  const asked = useRef(false)
  const ui = t.campaign

  useEffect(() => {
    if (preview || !user || asked.current) return
    asked.current = true
    fetch('/api/campaigns/next')
      .then((res) => (res.ok ? res.json() : null))
      .then((d: { offer: CampaignOffer | null } | null) => setOffer(d?.offer ?? null))
      .catch(() => {})
  }, [user, preview])

  if (!offer) return null

  const log = (kind: 'clicked' | 'dismissed') => {
    if (preview) return
    fetch(`/api/campaigns/${offer.id}/event`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind }),
    }).catch(() => {})
  }
  const close = () => { if (preview) return; setOffer(null); onClose?.() }

  const act = async () => {
    if (preview) return
    log('clicked')
    if (offer.cta_kind === 'invite' && user) {
      const url = inviteLink(user.id)
      try {
        if (navigator.share) {
          await navigator.share({ title: ui.inviteTitle, text: ui.inviteText, url })
          return close()
        }
      } catch { /* closed the share sheet: fall back to copying */ }
      await navigator.clipboard?.writeText(`${ui.inviteText} ${url}`).catch(() => {})
      setNote(ui.linkCopied)
      return
    }
    close()
    if (offer.cta_url.startsWith('/')) router.push(offer.cta_url)
    else if (offer.cta_url) window.open(offer.cta_url, '_blank', 'noopener')
  }

  const sheet = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="campaign-title"
      onClick={(e) => e.stopPropagation()}
      className="w-full max-w-lg space-y-4 rounded-t-3xl bg-card p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-3xl"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/12">
        <Gift className="h-6 w-6 text-primary" />
      </span>
      <div className="space-y-1.5">
        <h2 id="campaign-title" className="text-xl font-bold leading-snug">{offer.heading}</h2>
        {offer.body && <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-foreground/85">{offer.body}</p>}
      </div>
      {note && <p className="rounded-xl bg-green-600/10 px-3 py-2 text-sm font-medium text-green-700 dark:text-green-400">{note}</p>}
      <div className="space-y-2 pt-1">
        {offer.cta_kind !== 'none' && offer.cta_label && (
          <Button className="h-12 w-full text-base font-semibold" onClick={act}>{offer.cta_label}</Button>
        )}
        <Button variant="ghost" className="h-11 w-full text-[15px]" onClick={() => { if (!note) log('dismissed'); close() }}>{ui.later}</Button>
      </div>
    </div>
  )

  // In the admin editor: just the sheet, no overlay
  if (preview) return sheet

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={() => { if (!note) log('dismissed'); close() }}>
      {sheet}
    </div>
  )
}
