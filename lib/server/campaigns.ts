import { createAdminClient } from '@/lib/supabase/admin'
import { GLOBAL_GAP_HOURS, NEW_USER_QUIET_HOURS, matchesAudience, scheduleAllows, type LearnerFacts } from '@/lib/campaign-audience'
import { sourceLabel } from '@/lib/source-label'
import type { SignupSource } from '@/lib/signup-source'
import type { Campaign, CampaignOffer } from '@/types/campaign'

// ============================================
// Campaigns: which offer a learner sees now, and the facts the audience
// filters use. Service role only.
// ============================================

export const CAMPAIGN_FIELDS = 'id, name, heading, body, cta_kind, cta_label, cta_url, audience, frequency, every_days, max_shows, priority, starts_at, ends_at, active'

/** Facts about learners (all of them, or the given ids), with their emails for the admin preview */
export async function loadFacts(ids?: string[]): Promise<{ facts: LearnerFacts[]; emails: Map<string, string> }> {
  const db = createAdminClient()
  const users = ids
    ? (await Promise.all(ids.map((id) => db.auth.admin.getUserById(id)))).map((r) => r.data.user).filter((u) => !!u)
    : (await db.auth.admin.listUsers({ perPage: 1000 })).data.users
  const userIds = users.map((u) => u!.id)
  const profileQ = db.from('user_profiles').select('id, interface_language, signup_source')
  const langQ = db.from('user_language_settings').select('user_id, learning_language, level')
  const actQ = db.from('user_daily_activity').select('user_id, date').limit(10_000)
  const [profiles, langs, admins, activity] = await Promise.all([
    ids ? profileQ.in('id', userIds) : profileQ,
    ids ? langQ.in('user_id', userIds) : langQ,
    db.from('app_admins').select('user_id'),
    ids ? actQ.in('user_id', userIds) : actQ,
  ])
  const adminIds = new Set((admins.data ?? []).map((a) => a.user_id as string))
  const profileBy = new Map((profiles.data ?? []).map((p) => [p.id as string, p as { interface_language: string | null; signup_source: SignupSource | null }]))
  const days = new Map<string, Set<string>>()
  for (const a of activity.data ?? []) days.set(a.user_id, (days.get(a.user_id) ?? new Set()).add(a.date))

  const facts = users.map((u): LearnerFacts => {
    const d = [...(days.get(u!.id) ?? [])].sort()
    const l = (langs.data ?? []).filter((x) => x.user_id === u!.id)
    const p = profileBy.get(u!.id)
    return {
      id: u!.id,
      isAdmin: adminIds.has(u!.id),
      createdAt: u!.created_at,
      interfaceLang: p?.interface_language ?? null,
      learningLangs: l.map((x) => x.learning_language),
      levels: l.map((x) => x.level),
      activeDays: d.length,
      lastActiveDay: d.at(-1) ?? null,
      source: sourceLabel(p?.signup_source),
    }
  })
  return { facts, emails: new Map(users.map((u) => [u!.id, u!.email ?? ''])) }
}

/**
 * The offer to show this learner now (and logs it as shown), or null.
 * Global rules: one offer a day at most, none in the first day after sign-up
 * (unless the campaign names them directly).
 */
export async function nextOffer(userId: string): Promise<CampaignOffer | null> {
  const db = createAdminClient()
  const now = Date.now()
  const nowIso = new Date(now).toISOString()

  const [{ data: campaigns }, { data: events }] = await Promise.all([
    db.from('campaigns').select(CAMPAIGN_FIELDS).eq('active', true).lte('starts_at', nowIso)
      .or(`ends_at.is.null,ends_at.gt.${nowIso}`).order('priority', { ascending: false }).order('created_at', { ascending: false }),
    db.from('campaign_events').select('campaign_id, kind, created_at').eq('user_id', userId)
      .order('created_at', { ascending: false }).limit(500),
  ])
  if (!campaigns?.length) return null
  const shownLately = (events ?? []).some((e) => e.kind === 'shown' && now - Date.parse(e.created_at) < GLOBAL_GAP_HOURS * 3_600_000)
  if (shownLately) return null

  const { facts: [me] } = await loadFacts([userId])
  if (!me) return null
  const isNew = now - Date.parse(me.createdAt) < NEW_USER_QUIET_HOURS * 3_600_000

  for (const c of campaigns as Campaign[]) {
    if (isNew && c.audience.mode !== 'users') continue
    if (!matchesAudience(me, c.audience, now)) continue
    const mine = (events ?? []).filter((e) => e.campaign_id === c.id)
    const past = {
      shown: mine.filter((e) => e.kind === 'shown').map((e) => e.created_at),
      clicked: mine.some((e) => e.kind === 'clicked'),
      dismissedOnce: mine.some((e) => e.kind === 'dismissed'),
    }
    if (!scheduleAllows(c, past, now)) continue
    await db.from('campaign_events').insert({ campaign_id: c.id, user_id: userId, kind: 'shown' })
    return { id: c.id, heading: c.heading, body: c.body, cta_kind: c.cta_kind, cta_label: c.cta_label, cta_url: c.cta_url }
  }
  return null
}
