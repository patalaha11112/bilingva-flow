'use client'

import { useEffect } from 'react'
import { reportClientError } from '@/lib/report-error'

/** The whole app (its root layout) broke: a minimal page of its own, the error is logged */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    if (!error.digest) reportClientError('render', error)
  }, [error])

  return (
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, sans-serif', background: '#f8f4ee', color: '#2a211a', display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', margin: 0 }}>
        <div style={{ textAlign: 'center', padding: 24, maxWidth: 420 }}>
          <h1 style={{ fontSize: 24 }}>Something went wrong</h1>
          <p style={{ color: '#7a6e62' }}>We already know about it and will fix it. Please try again.</p>
          <button onClick={reset} style={{ marginTop: 12, height: 44, padding: '0 22px', borderRadius: 999, border: 0, background: '#b06a1f', color: 'white', fontWeight: 600, cursor: 'pointer' }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  )
}
