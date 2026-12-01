'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Settings } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** Hidden on the home page, which has its own top bar (language, level, settings) */
const OWN_TOP_BAR = ['/']

export function Header() {
  const pathname = usePathname()
  if (OWN_TOP_BAR.includes(pathname)) return null
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-lg">
      <div className="mx-auto flex h-14 max-w-lg items-center justify-between px-4">
        <Link href="/" className="text-xl font-bold tracking-tight">
          Bilingva Flow AI
        </Link>
        <Button variant="ghost" size="icon" asChild>
          <Link href="/settings">
            <Settings className="h-5 w-5" />
          </Link>
        </Button>
      </div>
    </header>
  )
}
