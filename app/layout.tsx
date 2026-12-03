import type { Metadata, Viewport } from 'next'
import { Geist } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { BottomNav } from '@/components/bottom-nav'
import { UserProvider } from '@/hooks/use-user'
import { OnboardingGate } from '@/components/onboarding-gate'
import { ReportPopup } from '@/components/report-popup'
import { SourceCapture } from '@/components/source-capture'
import { SupportLive } from '@/components/support-live'
import './globals.css'

const geist = Geist({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Bilingva Flow AI',
  description: 'Learn languages naturally with daily practice',
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f8f4ee' },
    { media: '(prefers-color-scheme: dark)', color: '#0e0c09' },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                const theme = localStorage.getItem('theme');
                if (theme === 'dark' || (!theme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                  document.documentElement.classList.add('dark');
                }
              })();
            `,
          }}
        />
      </head>
      <body className={`${geist.className} antialiased bg-background`}>
        <SourceCapture />
        <UserProvider>
          <SupportLive>
            <main className="pb-20">
              <OnboardingGate>{children}</OnboardingGate>
            </main>
            <BottomNav />
            <ReportPopup />
          </SupportLive>
        </UserProvider>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
