'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

/**
 * The app name, only where there is no app yet (sign in, sign up, first setup).
 * Inside the app every screen has its own title; settings open from home.
 */
const WITH_BRAND = ['/login', '/register', '/welcome']

export function Header() {
  const pathname = usePathname()
  if (!WITH_BRAND.includes(pathname)) return null
  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex h-14 max-w-lg items-center px-4">
        <Link href="/" className="text-xl font-bold tracking-tight">
          Bilingva Flow AI
        </Link>
      </div>
    </header>
  )
}
