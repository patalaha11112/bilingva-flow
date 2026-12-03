// ============================================
// Shared by the browser and the server: how an error is grouped and which
// browser errors are noise (extensions, harmless browser warnings). Pure, tested.
// ============================================

export type ErrorSource = 'client' | 'server' | 'ai'

/** The same error with different ids, numbers or quotes counts as one */
export function normalizeMessage(message: string): string {
  return message
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<id>')
    .replace(/\b\d+(\.\d+)?\b/g, '<n>')
    .replace(/(["'`]).{1,80}?\1/g, '<s>')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300)
}

/** A page address without its ids: /admin/users/<id> */
export function normalizePath(path: string | null | undefined): string {
  if (!path) return ''
  return path.split('?')[0].replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<id>').replace(/\/\d+(?=\/|$)/g, '/<n>')
}

/** Group key (FNV-1a, works the same in the browser and on the server) */
export function errorFingerprint(source: ErrorSource, kind: string, message: string, path?: string | null): string {
  const text = [source, kind, normalizeMessage(message), normalizePath(path)].join('|')
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return `${source}-${kind}-${(h >>> 0).toString(16).padStart(8, '0')}`
}

/** Browser errors that are not ours or not real problems */
export function isNoise(message: string, stack?: string | null): boolean {
  const text = `${message}\n${stack ?? ''}`
  return (
    /ResizeObserver loop/i.test(text) ||
    /^Script error\.?$/i.test(message.trim()) ||
    /(chrome|moz|safari)-extension:\/\//i.test(text) ||
    /Non-Error promise rejection captured/i.test(text) ||
    // Navigation cancelled by the user or the router
    /AbortError|The user aborted a request|NEXT_REDIRECT|NEXT_NOT_FOUND/i.test(text)
  )
}

export const ERROR_LIMITS = { message: 1000, stack: 4000, path: 300, userAgent: 300 } as const

/** "Chrome · Android", "Safari · iPhone": enough to know where it happened */
export function shortUserAgent(ua: string | null | undefined): string {
  if (!ua) return ''
  const os = /iPhone|iPad/.test(ua) ? (ua.includes('iPad') ? 'iPad' : 'iPhone')
    : /Android/.test(ua) ? 'Android'
    : /Mac OS X|Macintosh/.test(ua) ? 'Mac'
    : /Windows/.test(ua) ? 'Windows'
    : /Linux/.test(ua) ? 'Linux' : ''
  const browser = /Edg\//.test(ua) ? 'Edge'
    : /OPR\/|Opera/.test(ua) ? 'Opera'
    : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
    : /CriOS|Chrome\//.test(ua) ? 'Chrome'
    : /FxiOS|Firefox\//.test(ua) ? 'Firefox'
    : /Safari\//.test(ua) ? 'Safari' : ''
  return [browser, os].filter(Boolean).join(' · ')
}
