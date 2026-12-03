import type { Audience } from '@/lib/campaign-audience'

export type CtaKind = 'link' | 'invite' | 'none'
export type Frequency = 'once' | 'daily' | 'every_n'

/** What the learner sees */
export interface CampaignOffer {
  id: string
  heading: string
  body: string
  cta_kind: CtaKind
  cta_label: string
  cta_url: string
}

/** The admin's editable campaign */
export interface Campaign extends CampaignOffer {
  name: string
  audience: Audience
  frequency: Frequency
  every_days: number
  max_shows: number
  priority: number
  starts_at: string
  ends_at: string | null
  active: boolean
}

export interface CampaignWithStats extends Campaign {
  created_at: string
  /** Distinct learners */
  stats: { shown: number; clicked: number; dismissed: number }
}
