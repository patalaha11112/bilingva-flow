'use client'

import { CrashScreen } from '@/components/crash-screen'

/** A page broke while showing: a friendly screen instead of a blank one (the error is logged) */
export default function ErrorPage(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <CrashScreen {...props} />
}
