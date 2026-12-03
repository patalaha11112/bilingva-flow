import type { Campaign } from '@/types/campaign'

/** Running, off, waiting for its start date, or past its end date */
export function campaignStatus(c: Pick<Campaign, 'active' | 'starts_at' | 'ends_at'>, now = Date.now()) {
  if (c.ends_at && Date.parse(c.ends_at) <= now) return 'ended' as const
  if (!c.active) return 'paused' as const
  if (Date.parse(c.starts_at) > now) return 'scheduled' as const
  return 'active' as const
}
