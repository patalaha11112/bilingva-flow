'use client'

import type { ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { useT } from '@/hooks/use-t'

/**
 * A screen's own title, in the page's column (place it outside the content wrapper). With `back`, an arrow returns to the previous page
 * (the fallback covers direct links and reloads); `action` sits on the right.
 */
export function PageHeader({
  title,
  subtitle,
  back = false,
  fallbackHref = '/',
  action,
}: {
  title: string
  subtitle?: ReactNode
  back?: boolean
  fallbackHref?: string
  action?: ReactNode
}) {
  const router = useRouter()
  const { t } = useT()

  const goBack = () => {
    if (window.history.length > 1) router.back()
    else router.push(fallbackHref)
  }

  return (
    <header className="mx-auto flex max-w-lg items-start gap-1 px-4 pt-3.5 pb-1">
      {back && (
        <button
          onClick={goBack}
          aria-label={t.common.back}
          className="-ml-2.5 flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-accent"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
      )}
      <div className={back ? 'min-w-0 flex-1 pt-1.5' : 'min-w-0 flex-1 pt-1'}>
        <h1 className={back ? 'text-[22px] font-bold leading-tight' : 'text-[26px] font-bold leading-tight tracking-tight'}>{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action && <div className="-mr-2 flex-shrink-0">{action}</div>}
    </header>
  )
}
