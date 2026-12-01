'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import type { AuthError } from '@supabase/supabase-js'
import { useUser } from '@/hooks/use-user'
import { useT } from '@/hooks/use-t'
import { Button } from '@/components/ui/button'
import { AuthShell, Field } from '@/components/auth-shell'

export default function LoginPage() {
  const router = useRouter()
  const { refetch } = useUser()
  const { t } = useT()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleLogin() {
    setLoading(true)
    setError('')
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setError(authErrorText(error, t.auth.errors))
      setLoading(false)
    } else {
      // Load the profile before leaving, so the home page doesn't see a signed-out state
      await refetch()
      router.push('/')
      router.refresh()
    }
  }

  async function handleGoogle() {
    const supabase = createClient()
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${location.origin}/auth/callback` }
    })
  }

  async function handleApple() {
    const supabase = createClient()
    await supabase.auth.signInWithOAuth({
      provider: 'apple',
      options: { redirectTo: `${location.origin}/auth/callback` }
    })
  }

  return (
    <AuthShell title={t.auth.loginTitle} subtitle={t.auth.loginSubtitle}>
      <form
        className="space-y-4"
        onSubmit={(e) => { e.preventDefault(); handleLogin() }}
      >
        <Field id="email" label={t.auth.email} type="email" autoComplete="email" placeholder="you@example.com"
          value={email} onChange={e => setEmail(e.target.value)} />
        <Field id="password" label={t.auth.password} type="password" autoComplete="current-password" placeholder="••••••••"
          value={password} onChange={e => setPassword(e.target.value)} />
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="h-14 w-full text-base font-semibold" disabled={loading}>
          {loading ? t.auth.loggingIn : t.auth.loginButton}
        </Button>
      </form>

      <div className="flex items-center gap-3 text-[13px] text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        {t.auth.or}
        <span className="h-px flex-1 bg-border" />
      </div>

      <Button variant="outline" className="h-12 w-full gap-2.5 bg-card text-base font-semibold" onClick={handleGoogle}>
        <GoogleMark /> {t.auth.loginWithGoogle}
      </Button>

      <p className="pt-2 text-center text-[15px] text-muted-foreground">
        {t.auth.noAccount}{' '}
        <Link href="/register" className="font-semibold text-primary">{t.auth.registerLink}</Link>
      </p>
    </AuthShell>
  )
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

/** Supabase auth error in the interface language; unknown codes fall back to Supabase's own message */
function authErrorText(error: AuthError, errors: Record<string, string>): string {
  return (error.code && errors[error.code]) || error.message
}
