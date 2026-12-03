'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Menu, X } from 'lucide-react'

/** The header's links on a phone: a button that opens them under the header */
export function MobileMenu({ links, login, cta, openLabel, closeLabel }: {
  links: { href: string; label: string }[]
  login: { href: string; label: string }
  cta: { href: string; label: string }
  openLabel: string
  closeLabel: string
}) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="site-mobile-menu"
        aria-label={open ? closeLabel : openLabel}
        className="-mr-2 flex h-10 w-10 items-center justify-center rounded-xl hover:bg-accent"
      >
        {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
      </button>
      {open && (
        <nav id="site-mobile-menu" className="absolute inset-x-0 top-full border-b border-border bg-background px-5 pb-6 pt-2 shadow-lg">
          {links.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="block border-b border-border/60 py-3.5 text-[17px] font-medium">
              {l.label}
            </Link>
          ))}
          <div className="mt-5 grid grid-cols-2 gap-3">
            <Link href={login.href} className="flex h-12 items-center justify-center rounded-full border border-border bg-card font-semibold">{login.label}</Link>
            <Link href={cta.href} className="flex h-12 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground">{cta.label}</Link>
          </div>
        </nav>
      )}
    </div>
  )
}
