import { ERROR_LIMITS, errorFingerprint, isNoise } from '@/lib/errors'

// ============================================
// Browser side of the error log: sends what a person ran into to
// /api/errors. Each distinct error is sent once per page load.
// ============================================

type Kind = 'js' | 'promise' | 'render' | 'api' | 'network'

const sent = new Set<string>()

/** Local runs and automated browsers are tests, not people */
function isTestRun() {
  return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || navigator.webdriver || /HeadlessChrome/.test(navigator.userAgent)
}

// A request the browser drops because the person switched apps, locked the
// phone or left the page ("Load failed" on iPhone) is not an error of ours
let leaving = false
if (typeof window !== 'undefined') {
  addEventListener('pagehide', () => { leaving = true })
  addEventListener('pageshow', () => { leaving = false })
  // iPhone rejects the dropped request only when the person comes back, so the
  // flag stays on for a few seconds after the page is visible again
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') leaving = true
    else setTimeout(() => { if (document.visibilityState === 'visible') leaving = false }, 5000)
  })
}

export function reportClientError(kind: Kind, error: unknown, context?: Record<string, string | number | boolean | null>) {
  try {
    const message = (error instanceof Error ? error.message : String(error ?? '')).slice(0, ERROR_LIMITS.message) || 'Unknown error'
    const stack = error instanceof Error ? error.stack?.slice(0, ERROR_LIMITS.stack) ?? null : null
    if (isNoise(message, stack) || isTestRun()) return
    const path = location.pathname.slice(0, ERROR_LIMITS.path)
    const key = errorFingerprint('client', kind, message, path)
    if (sent.has(key) || sent.size > 20) return
    sent.add(key)
    const body = JSON.stringify({ kind, message, stack, path, context: context ?? null })
    // Bypasses our own fetch watcher, and survives the page closing
    if (!navigator.sendBeacon?.('/api/errors', new Blob([body], { type: 'application/json' }))) {
      void realFetch('/api/errors', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {})
    }
  } catch { /* never let reporting break the page */ }
}

let realFetch: typeof fetch = (...args) => fetch(...args)

/**
 * Watches the app's own API calls: a 5xx answer (the person sees "something
 * went wrong") or a failed request is reported with the address and status.
 */
export function watchApiErrors() {
  if (typeof window === 'undefined' || (window as { __bfFetchWatched?: boolean }).__bfFetchWatched) return
  ;(window as { __bfFetchWatched?: boolean }).__bfFetchWatched = true
  const original = window.fetch.bind(window)
  realFetch = original
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const ours = url.startsWith('/api/') || url.startsWith(`${location.origin}/api/`)
    const endpoint = ours ? new URL(url, location.origin).pathname : ''
    if (!ours || endpoint === '/api/errors') return original(input, init)
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()
    try {
      const res = await original(input, init)
      if (res.status >= 500) {
        // The error code our API returns, if any (never the request body)
        const code = await res.clone().json().then((b: { code?: string; error?: string }) => b?.code ?? b?.error ?? null).catch(() => null)
        reportClientError('api', new Error(`${method} ${endpoint} → ${res.status}${code ? ` (${String(code).slice(0, 60)})` : ''}`),
          { endpoint, status: res.status, method, code: code ? String(code).slice(0, 60) : null })
      }
      return res
    } catch (err) {
      const cutOff = leaving || document.visibilityState === 'hidden' || !navigator.onLine
      if (!(err instanceof DOMException && err.name === 'AbortError') && !cutOff) {
        reportClientError('network', new Error(`${method} ${endpoint}: ${err instanceof Error ? err.message : 'failed'}`), { endpoint, method })
      }
      throw err
    }
  }
}
