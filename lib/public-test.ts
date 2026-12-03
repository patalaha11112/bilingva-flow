import { STEP_TRANSLATE } from '@/core/placement-ladder'

// ============================================
// The site's open level test: limits that keep the free AI quota for
// learners, and small helpers (pure, tested).
// ============================================

export const PUBLIC_TEST_LIMITS = {
  /** Tests one visitor (IP) may start in 24 hours */
  perVisitorPerDay: 2,
  /** Tests everyone together may start in 24 hours (PUBLIC_TESTS_PER_DAY overrides) */
  perDay: 15,
  /** AI checks of translations in one test (step 2 asks at most this many) */
  checksPerTest: STEP_TRANSLATE.max,
  /** A test must be finished within this time */
  sessionHours: 3,
} as const

export type StartDecision = 'ok' | 'limit_reached' | 'busy'

/** May a visitor start a test? Their own limit first, then everyone's */
export function startDecision(visitorToday: number, everyoneToday: number, perDay: number = PUBLIC_TEST_LIMITS.perDay): StartDecision {
  if (visitorToday >= PUBLIC_TEST_LIMITS.perVisitorPerDay) return 'limit_reached'
  if (everyoneToday >= perDay) return 'busy'
  return 'ok'
}

/** Testing a language through itself makes no sense: pt-BR with a Portuguese interface, en with English */
export function validPair(language: string, interfaceLanguage: string): boolean {
  return language.split('-')[0].toLowerCase() !== interfaceLanguage.toLowerCase()
}

const ALPHABET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/** Public certificate id: 10 characters without look-alikes (0/O, 1/l/I) */
export function newShareId(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  return Array.from(random(10), (b) => ALPHABET[b % ALPHABET.length]).join('')
}

export const SHARE_ID_RE = /^[a-zA-Z0-9]{10}$/

/** "Certificate ID" shown on the certificate: BF-XXXX-XXXX from the share id */
export function certificateNumber(shareId: string): string {
  const s = shareId.toUpperCase()
  return `BF-${s.slice(0, 5)}-${s.slice(5, 10)}`
}
