import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin } from '@/lib/server/admin-guard'
import { DAILY_GOALS } from '@/lib/daily-goals'
import type { AdminStats, AdminUserRow } from '@/types/admin-stats'
import type { SignupSource } from '@/lib/signup-source'

// Admins only (public.app_admins). Reads every learner's data with the
// service role, so the check above all else must stay first.
// Fine for the first few hundred users; past that, move the sums into SQL.

const DAY = 86_400_000
const ROWS = 10_000

export async function GET() {
  try {
    const guard = await requireAdmin()
    if (guard.error) return guard.error

    const db = createAdminClient()
    const { data: auth, error: authError } = await db.auth.admin.listUsers({ perPage: 1000 })
    if (authError) throw authError

    const [langs, admins, activity, backs, essays, opened, tests, sets, reports] = await Promise.all([
      db.from('user_language_settings').select('user_id, learning_language, level, is_active'),
      db.from('app_admins').select('user_id'),
      db.from('user_daily_activity').select('user_id, date, sentences_done, back_translation_done, essay_done').limit(ROWS),
      db.from('back_translations').select('user_id, back_at, ai_score').not('back_at', 'is', null).limit(ROWS),
      db.from('user_essays').select('user_id, created_at, ai_score').limit(ROWS),
      db.from('user_sentences').select('user_id, last_shown_at, all_understood').limit(ROWS),
      db.from('placement_results').select('user_id, created_at').limit(ROWS),
      db.from('sentence_sets').select('user_id, created_at, essay_topic').limit(ROWS),
      db.from('weekly_reports').select('user_id, updated_at, report').limit(ROWS),
    ])
    // Newer columns may be missing until their migrations run
    let profiles = await db.from('user_profiles').select('id, interface_language, about_me, last_seen_at, signup_source')
    if (profiles.error) profiles = await db.from('user_profiles').select('id, interface_language, about_me, last_seen_at')
    if (profiles.error) profiles = await db.from('user_profiles').select('id, interface_language, about_me')
    const unread = await db.from('support_threads').select('user_id', { count: 'exact', head: true }).eq('unread_admin', true)

    const adminIds = new Set((admins.data ?? []).map((a) => a.user_id as string))
    const by = <T extends { user_id: string }>(rows: T[] | null) => {
      const map = new Map<string, T[]>()
      for (const r of rows ?? []) map.set(r.user_id, [...(map.get(r.user_id) ?? []), r])
      return map
    }
    const actBy = by(activity.data), backBy = by(backs.data), essayBy = by(essays.data)
    const openBy = by(opened.data), testBy = by(tests.data), langBy = by(langs.data)
    const avg = (xs: (number | null)[]) => {
      const v = xs.filter((x): x is number => typeof x === 'number')
      return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null
    }

    const users: AdminUserRow[] = auth.users.map((u) => {
      const p = (profiles.data ?? []).find((x) => x.id === u.id) as
        { interface_language?: string; about_me?: string | null; last_seen_at?: string | null; signup_source?: SignupSource | null } | undefined
      const act = actBy.get(u.id) ?? []
      const days = [...new Set(act.map((a) => a.date as string))].sort()
      const open = openBy.get(u.id) ?? []
      const bt = backBy.get(u.id) ?? []
      const es = essayBy.get(u.id) ?? []
      return {
        id: u.id,
        email: u.email ?? '',
        provider: u.app_metadata?.provider ?? 'email',
        isAdmin: adminIds.has(u.id),
        createdAt: u.created_at,
        lastSignInAt: u.last_sign_in_at ?? null,
        lastSeenAt: p?.last_seen_at ?? null,
        source: sourceLabel(p?.signup_source),
        interfaceLanguage: p?.interface_language ?? null,
        aboutMe: !!p?.about_me?.trim(),
        languages: (langBy.get(u.id) ?? []).map((l) => ({ language: l.learning_language, level: l.level, active: !!l.is_active })),
        levelTests: (testBy.get(u.id) ?? []).length,
        activeDays: days.length,
        fullDays: act.filter((a) => a.sentences_done >= DAILY_GOALS.sentencesViewed && a.back_translation_done && a.essay_done).length,
        firstActiveDay: days[0] ?? null,
        lastActiveDay: days.at(-1) ?? null,
        sentencesOpened: open.filter((o) => o.last_shown_at).length,
        sentencesUnderstood: open.filter((o) => o.all_understood).length,
        backTDone: bt.length,
        backTAvg: avg(bt.map((b) => b.ai_score)),
        essays: es.length,
        essayAvg: avg(es.map((e) => e.ai_score)),
      }
    })

    // Most recently active first
    const recent = (u: AdminUserRow) => u.lastSeenAt ?? u.lastActiveDay ?? u.lastSignInAt ?? u.createdAt
    users.sort((a, b) => (recent(a) < recent(b) ? 1 : -1))

    const learners = users.filter((u) => !u.isAdmin)
    const now = Date.now()
    const today = new Date(now).toISOString().slice(0, 10)
    const weekAgo = new Date(now - 6 * DAY).toISOString().slice(0, 10)
    const activeOn = (u: AdminUserRow, from: string) =>
      (actBy.get(u.id) ?? []).some((a) => a.date >= from) || (!!u.lastSeenAt && u.lastSeenAt.slice(0, 10) >= from)

    // AI requests by what they left behind: a back-translation check, an essay
    // review, a new set (its sentences, then its essay topic), a weekly report
    const since = (iso: string, from: number) => Date.parse(iso) >= from
    const aiSince = (from: number) =>
      (backs.data ?? []).filter((b) => since(b.back_at as string, from)).length +
      (essays.data ?? []).filter((e) => since(e.created_at, from)).length +
      (sets.data ?? []).filter((s) => since(s.created_at, from)).reduce((n, s) => n + (s.essay_topic ? 2 : 1), 0) +
      (reports.data ?? []).filter((r) => since(r.updated_at, from) && !(r.report as { insufficient?: boolean } | null)?.insufficient).length

    const stats: AdminStats = {
      totals: {
        users: learners.length,
        new7d: learners.filter((u) => Date.parse(u.createdAt) >= now - 7 * DAY).length,
        activeToday: learners.filter((u) => activeOn(u, today)).length,
        active7d: learners.filter((u) => activeOn(u, weekAgo)).length,
      },
      funnel: {
        registered: learners.length,
        levelTest: learners.filter((u) => u.levelTests > 0).length,
        openedSentence: learners.filter((u) => u.sentencesOpened > 0).length,
        backT: learners.filter((u) => u.backTDone > 0).length,
        essay: learners.filter((u) => u.essays > 0).length,
        fullDay: learners.filter((u) => u.fullDays > 0).length,
        returned: learners.filter((u) => u.activeDays >= 2).length,
      },
      sources: [...learners.reduce((m, u) => m.set(u.source ?? '—', (m.get(u.source ?? '—') ?? 0) + 1), new Map<string, number>())]
        .map(([source, n]) => ({ source, users: n })).sort((a, b) => b.users - a.users),
      supportUnread: unread.count ?? 0,
      ai: { today: aiSince(Date.parse(`${today}T00:00:00Z`)), last7d: aiSince(now - 7 * DAY) },
      users,
    }
    return NextResponse.json(stats)
  } catch (err) {
    console.error('[admin] stats error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}

/** A short name for where a learner came from */
function sourceLabel(src: SignupSource | null | undefined): string | null {
  if (src === undefined || src === null) return null
  if (src.utm_source) return src.utm_source
  if (src.referrer) {
    try { return new URL(src.referrer).host.replace(/^www\./, '') } catch { return src.referrer }
  }
  return 'direct'
}
