import { z } from 'zod'

const langs = z.array(z.string().max(10)).max(20).optional()
const days = z.number().int().min(0).max(3650).nullable().optional()

export const AudienceSchema = z.object({
  mode: z.enum(['all', 'users', 'filter']),
  userIds: z.array(z.string().uuid()).max(1000).optional(),
  interfaceLangs: langs,
  learningLangs: langs,
  levels: z.array(z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2'])).optional(),
  activeWithinDays: days,
  inactiveForDays: days,
  registeredWithinDays: days,
  registeredBeforeDays: days,
  minActiveDays: days,
  sources: z.array(z.string().max(100)).max(50).optional(),
})

/** Internal links ("/settings") or https links only */
const url = z.string().trim().max(500).refine((u) => u === '' || u.startsWith('/') || /^https:\/\//.test(u), 'url')

export const CampaignSchema = z.object({
  name: z.string().trim().min(1).max(120),
  heading: z.string().trim().min(1).max(120),
  body: z.string().trim().max(600).default(''),
  cta_kind: z.enum(['link', 'invite', 'none']),
  cta_label: z.string().trim().max(40).default(''),
  cta_url: url.default(''),
  audience: AudienceSchema,
  frequency: z.enum(['once', 'daily', 'every_n']),
  every_days: z.number().int().min(1).max(60),
  max_shows: z.number().int().min(1).max(100),
  priority: z.number().int().min(-100).max(100).default(0),
  starts_at: z.string().datetime({ offset: true }),
  ends_at: z.string().datetime({ offset: true }).nullable(),
  active: z.boolean(),
})
