// Where a learner came from: kept on the first visit (before sign-up) and
// sent once after signing in (POST /api/account/seen). First touch wins.

const KEY = 'bf_signup_source'

export type SignupSource = {
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
  /** The site the visitor came from (not our own) */
  referrer?: string
  /** First page opened */
  landing?: string
  at: string
}

/** Remembers this visit as the source, unless one is already kept */
export function captureSignupSource() {
  try {
    if (localStorage.getItem(KEY)) return
    const params = new URLSearchParams(location.search)
    const ref = document.referrer && new URL(document.referrer).host !== location.host ? document.referrer : undefined
    const source: SignupSource = {
      utm_source: params.get('utm_source') ?? undefined,
      utm_medium: params.get('utm_medium') ?? undefined,
      utm_campaign: params.get('utm_campaign') ?? undefined,
      referrer: ref,
      landing: location.pathname,
      at: new Date().toISOString(),
    }
    localStorage.setItem(KEY, JSON.stringify(source))
  } catch { /* private mode, bad referrer URL */ }
}

export function readSignupSource(): SignupSource | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as SignupSource) : null
  } catch {
    return null
  }
}
