'use client'

import { useState, useSyncExternalStore } from 'react'
import { Check, Download, Link2, Share2 } from 'lucide-react'
import type { PageContent } from '@/lib/site/pages'

const noSubscribe = () => () => {}

/** Share the certificate: the phone's share sheet, the networks, LinkedIn's profile, the link, the picture */
export function ShareCertificate({ c, pageUrl, downloadUrl, shareText, linkedIn }: {
  c: PageContent
  pageUrl: string
  downloadUrl: string
  shareText: string
  linkedIn: { name: string; issueYear: number; issueMonth: number; certId: string }
}) {
  const [copied, setCopied] = useState(false)
  // The phone's own share sheet exists only in the browser (the server renders without it)
  const canShare = useSyncExternalStore(noSubscribe, () => 'share' in navigator, () => false)
  const u = encodeURIComponent(pageUrl)
  const text = encodeURIComponent(shareText)

  const networks = [
    { name: 'WhatsApp', href: `https://wa.me/?text=${text}%20${u}` },
    { name: 'Telegram', href: `https://t.me/share/url?url=${u}&text=${text}` },
    { name: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { name: 'X', href: `https://twitter.com/intent/tweet?text=${text}&url=${u}` },
    { name: 'LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
  ]
  const addToProfile = 'https://www.linkedin.com/profile/add?' + new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: linkedIn.name,
    organizationName: 'Become Bilingva',
    issueYear: String(linkedIn.issueYear),
    issueMonth: String(linkedIn.issueMonth),
    certUrl: pageUrl,
    certId: linkedIn.certId,
  })

  const copy = async () => {
    await navigator.clipboard?.writeText(pageUrl).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }
  const nativeShare = () => navigator.share?.({ text: shareText, url: pageUrl }).catch(() => {})

  const pill = 'inline-flex h-11 items-center justify-center gap-2 rounded-full border border-border bg-card px-5 text-[15px] font-medium transition-colors hover:bg-accent'
  return (
    <section className="space-y-5 rounded-[2rem] border border-border bg-card p-6 text-center sm:p-8">
      <h2 className="text-2xl font-bold tracking-tight">{c['certPage.share']}</h2>
      <div className="flex flex-wrap justify-center gap-2.5">
        {canShare && (
          <button type="button" onClick={nativeShare} className={`${pill} border-primary bg-primary text-primary-foreground hover:bg-primary/90`}>
            <Share2 className="h-4 w-4" /> {c['certPage.share']}
          </button>
        )}
        {networks.map((n) => (
          <a key={n.name} href={n.href} target="_blank" rel="noopener noreferrer" className={pill}>{n.name}</a>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-2.5">
        <a href={addToProfile} target="_blank" rel="noopener noreferrer" className={pill}>{c['certPage.linkedin']}</a>
        <a href={downloadUrl} download className={pill}><Download className="h-4 w-4" /> {c['certPage.download']}</a>
        <button type="button" onClick={copy} className={pill} aria-live="polite">
          {copied ? <><Check className="h-4 w-4 text-green-600" /> {c['certPage.copied']}</> : <><Link2 className="h-4 w-4" /> {c['certPage.copy']}</>}
        </button>
      </div>
    </section>
  )
}
