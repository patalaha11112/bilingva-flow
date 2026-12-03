import type { SignupSource } from '@/lib/signup-source'

/** A short name for where a learner came from: utm_source, else the referring site, else "direct"; null when not recorded */
export function sourceLabel(src: SignupSource | null | undefined): string | null {
  if (src === undefined || src === null) return null
  if (src.utm_source) return src.utm_source
  if (src.referrer) {
    try { return new URL(src.referrer).host.replace(/^www\./, '') } catch { return src.referrer }
  }
  return 'direct'
}
