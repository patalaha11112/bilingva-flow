'use client'

import { usePathname } from 'next/navigation'
import { BottomNav } from '@/components/bottom-nav'
import { UserProvider } from '@/hooks/use-user'
import { OnboardingGate } from '@/components/onboarding-gate'
import { ReportPopup } from '@/components/report-popup'
import { SupportLive } from '@/components/support-live'
import { isSitePath } from '@/lib/site/config'

/**
 * The app's frame (signed-in user, live support, bottom tabs, popups).
 * The public site (/en/…) has its own header and footer and needs none of it.
 */
export function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  if (isSitePath(pathname)) return <>{children}</>

  return (
    <UserProvider>
      <SupportLive>
        <main className="pb-[calc(5rem+env(safe-area-inset-bottom))]">
          <OnboardingGate>{children}</OnboardingGate>
        </main>
        <BottomNav />
        <ReportPopup />
      </SupportLive>
    </UserProvider>
  )
}
