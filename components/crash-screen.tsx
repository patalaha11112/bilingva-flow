'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { RotateCcw } from 'lucide-react'
import { getMessages } from '@/locales'
import { INTERFACE_LANG_CODES } from '@/lib/languages'
import { reportClientError } from '@/lib/report-error'
import type { InterfaceLang } from '@/types/database'

const noSubscribe = () => () => {}
function browserLang(): InterfaceLang {
  const code = navigator.language.slice(0, 2).toLowerCase()
  return (INTERFACE_LANG_CODES as string[]).includes(code) ? (code as InterfaceLang) : 'en'
}

/** Shown instead of a broken screen: the error is logged, the person can try again */
export function CrashScreen({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const lang = useSyncExternalStore(noSubscribe, browserLang, () => 'en' as InterfaceLang)
  const ui = getMessages(lang).crash

  useEffect(() => {
    // Server errors are already logged on the server (they arrive here with a digest only)
    if (!error.digest) reportClientError('render', error)
  }, [error])

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-5 px-6 text-center">
      <span className="text-5xl" aria-hidden="true">🙈</span>
      <h1 className="text-2xl font-bold tracking-tight">{ui.title}</h1>
      <p className="text-[15px] leading-relaxed text-muted-foreground">{ui.text}</p>
      <div className="flex flex-wrap justify-center gap-2.5">
        <button onClick={reset} className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 font-semibold text-primary-foreground">
          <RotateCcw className="h-4 w-4" /> {ui.retry}
        </button>
        {/* A full reload on purpose: it clears whatever state broke the screen */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="inline-flex h-12 items-center rounded-full border border-border bg-card px-6 font-semibold">{ui.home}</a>
      </div>
      {error.digest && <p className="text-xs text-muted-foreground/70">{ui.code}: {error.digest}</p>}
    </div>
  )
}
