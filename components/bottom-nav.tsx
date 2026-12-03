'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, MessageSquareText, Repeat2, PenLine } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useT } from '@/hooks/use-t'

const navItems = [
  { href: '/', icon: Home, key: 'home' as const },
  { href: '/sentences', icon: MessageSquareText, key: 'sentences' as const },
  { href: '/back-t', icon: Repeat2, key: 'backT' as const },
  { href: '/essay', icon: PenLine, key: 'essay' as const },
]

export function BottomNav() {
  const pathname = usePathname()
  const { t } = useT()

  // The admin panel has its own navigation; the support chat its own input bar
  const hidden = ['/login', '/register', '/welcome', '/level-test', '/support'].includes(pathname) || pathname.startsWith('/admin')
  if (hidden) return null

  return (
    <nav aria-label={t.nav.label} className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg">
      <div className="mx-auto grid h-16 max-w-lg grid-cols-4 px-2">
        {navItems.map(({ href, icon: Icon, key }) => {
          const isActive = pathname === href
          return (
            <Link
              key={href}
              href={href}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'flex flex-col items-center justify-center gap-1 text-xs transition-colors',
                isActive ? 'font-semibold text-primary' : 'font-medium text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon className={cn('h-[22px] w-[22px]', isActive && 'stroke-[2.3]')} />
              <span>{t.nav[key]}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
