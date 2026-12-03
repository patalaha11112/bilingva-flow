'use client'

import { useState } from 'react'
import Link from 'next/link'
import type { AuthError } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { useT } from '@/hooks/use-t'
import { Button } from '@/components/ui/button'
import { AuthShell, Field } from '@/components/auth-shell'
import { GoogleButton } from '@/components/google-button'
import { MailCheck } from 'lucide-react'

export default function RegisterPage() {
  const { t } = useT()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  async function handleRegister() {
    setLoading(true)
    setError('')
    const supabase = createClient()
    const { error } = await supabase.auth.signUp({ email, password })
    if (error) {
      setError(authErrorText(error, t.auth.errors))
      setLoading(false)
    } else {
      setSuccess(true)
    }
  }

  if (success) {
    return (
      <AuthShell title={t.auth.checkEmailTitle}>
        <div className="flex items-start gap-3.5 rounded-2xl border border-border bg-card p-5">
          <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-primary/12 text-primary">
            <MailCheck className="h-[22px] w-[22px]" />
          </span>
          <p className="text-[15px] leading-relaxed">{t.auth.checkEmailText(email)}</p>
        </div>
        <p className="text-center text-[15px] text-muted-foreground">
          <Link href="/login" className="font-semibold text-primary">{t.auth.loginLink}</Link>
        </p>
      </AuthShell>
    )
  }

  return (
    <AuthShell title={t.auth.registerTitle} subtitle={t.auth.registerSubtitle}>
      {/* Google first: one tap, no password to invent */}
      <GoogleButton label={t.auth.continueWithGoogle} errorText={t.auth.googleFailed} />

      <div className="flex items-center gap-3 text-[13px] text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        {t.auth.orEmail}
        <span className="h-px flex-1 bg-border" />
      </div>

      <form
        className="space-y-4"
        onSubmit={(e) => { e.preventDefault(); handleRegister() }}
      >
        <Field id="email" label={t.auth.email} type="email" autoComplete="email" placeholder="you@example.com"
          value={email} onChange={e => setEmail(e.target.value)} />
        <Field id="password" label={t.auth.password} type="password" autoComplete="new-password" placeholder="••••••••"
          value={password} onChange={e => setPassword(e.target.value)} />
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="h-14 w-full text-base font-semibold" disabled={loading}>
          {loading ? t.auth.registering : t.auth.registerButton}
        </Button>
      </form>

      <p className="pt-2 text-center text-[15px] text-muted-foreground">
        {t.auth.haveAccount}{' '}
        <Link href="/login" className="font-semibold text-primary">{t.auth.loginLink}</Link>
      </p>
    </AuthShell>
  )
}

/** Supabase auth error in the interface language; unknown codes fall back to Supabase's own message */
function authErrorText(error: AuthError, errors: Record<string, string>): string {
  return (error.code && errors[error.code]) || error.message
}
