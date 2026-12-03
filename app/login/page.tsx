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
import { GoogleButton } from '@/components/google-button'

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

      <GoogleButton label={t.auth.loginWithGoogle} errorText={t.auth.googleFailed} />

      <p className="pt-2 text-center text-[15px] text-muted-foreground">
        {t.auth.noAccount}{' '}
        <Link href="/register" className="font-semibold text-primary">{t.auth.registerLink}</Link>
      </p>
    </AuthShell>
  )
}

/** Supabase auth error in the interface language; unknown codes fall back to Supabase's own message */
function authErrorText(error: AuthError, errors: Record<string, string>): string {
  return (error.code && errors[error.code]) || error.message
}
