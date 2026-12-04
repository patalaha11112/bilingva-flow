import type { Metadata, Viewport } from 'next'
import { Geist } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { AppChrome } from '@/components/app-chrome'
import { SourceCapture } from '@/components/source-capture'
import './globals.css'
import { SITE_INDEXABLE } from '@/lib/site/config'

const geist = Geist({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Bilingva Flow AI',
  description: 'Learn languages naturally with daily practice',
  // noindex on every page until launch (pages already known drop out of search)
  ...(SITE_INDEXABLE ? {} : { robots: { index: false, follow: false } }),
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Lets env(safe-area-inset-*) work: Chrome on Android (edge-to-edge) and
  // iPhones draw the page under the system bars, and the fixed bottom menu
  // must stay above them
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f8f4ee' },
    { media: '(prefers-color-scheme: dark)', color: '#23262b' },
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
        <AppChrome>{children}</AppChrome>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
