import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin } from '@/lib/server/admin-guard'
import { parseBody } from '@/lib/server/validation'
import { DAILY_GOALS } from '@/lib/daily-goals'
import type { SignupSource } from '@/lib/signup-source'
import type { AdminNote, AdminUserDetail, TimelineEvent } from '@/types/admin-user'
import { personaOf } from '@/lib/server/persona'

type Ctx = { params: Promise<{ id: string }> }
const Id = z.string().uuid()

/** One learner: profile, where they came from, everything they did, support, admins' notes */
export async function GET(_request: NextRequest, { params }: Ctx) {
  try {
    const guard = await requireAdmin()
    if (guard.error) return guard.error
    const id = Id.parse((await params).id)
    const db = createAdminClient()

    const { data: authData, error: authError } = await db.auth.admin.getUserById(id)
    if (authError || !authData.user) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    const u = authData.user

    const [profile, langs, admin, activity, backs, essays, opened, tests, reports, thread, messages, notes] = await Promise.all([
      db.from('user_profiles').select('*').eq('id', id).maybeSingle(),
      db.from('user_language_settings').select('learning_language, level, is_active').eq('user_id', id),
      db.from('app_admins').select('user_id').eq('user_id', id).maybeSingle(),
      db.from('user_daily_activity').select('date, sentences_done, back_translation_done, essay_done, updated_at').eq('user_id', id),
      db.from('back_translations').select('back_at, ai_score, back_text').eq('user_id', id).not('back_at', 'is', null),
      db.from('user_essays').select('created_at, ai_score, word_count, is_bonus, topic').eq('user_id', id),
      db.from('user_sentences').select('last_shown_at, all_understood').eq('user_id', id),
      db.from('placement_results').select('created_at, language, result').eq('user_id', id),
      db.from('weekly_reports').select('updated_at, is_interim, level_estimate, report').eq('user_id', id),
      db.from('support_threads').select('status, tag, unread_admin').eq('user_id', id).maybeSingle(),
      db.from('support_messages').select('created_at, author, body').eq('user_id', id),
      db.from('admin_notes').select('id, body, author_id, created_at').eq('user_id', id).order('created_at', { ascending: false }),
    ])

    const p = (profile.data ?? {}) as { interface_language?: string; about_me?: string | null; learning_goal?: string | null; gender?: string | null; birth_year?: number | null; birth_month?: number | null; last_seen_at?: string | null; signup_source?: SignupSource | null }
    const avg = (xs: (number | null)[]) => {
      const v = xs.filter((x): x is number => typeof x === 'number')
      return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null
    }
    const days = activity.data ?? []
    const isFull = (d: { sentences_done: number; back_translation_done: boolean; essay_done: boolean }) =>
      d.sentences_done >= DAILY_GOALS.sentencesViewed && d.back_translation_done && d.essay_done

    const timeline: TimelineEvent[] = [
      { kind: 'registered', at: u.created_at },
      ...(tests.data ?? []).map((t) => {
        const r = t.result as { sublevel?: string; level?: string } | null
        return { kind: 'level_test' as const, at: t.created_at, language: t.language, level: r?.sublevel ?? r?.level ?? '?' }
      }),
      ...days.map((d) => ({
        kind: 'day' as const, at: `${d.date}T23:59:59`, sentences: d.sentences_done ?? 0,
        backT: !!d.back_translation_done, essay: !!d.essay_done, full: isFull(d),
      })),
      ...(essays.data ?? []).map((e) => ({
        kind: 'essay' as const, at: e.created_at, score: e.ai_score, words: e.word_count ?? 0, bonus: !!e.is_bonus, topic: e.topic ?? '',
      })),
      ...(backs.data ?? []).map((b) => ({ kind: 'back_t' as const, at: b.back_at as string, score: b.ai_score, text: (b.back_text ?? '').slice(0, 120) })),
      ...(reports.data ?? [])
        .filter((r) => !(r.report as { insufficient?: boolean } | null)?.insufficient)
        .map((r) => ({ kind: 'report' as const, at: r.updated_at, interim: !!r.is_interim, level: r.level_estimate })),
      ...(messages.data ?? []).map((m) => ({ kind: 'support' as const, at: m.created_at, author: m.author, text: m.body.slice(0, 120) })),
    ]
    timeline.sort((a, b) => (a.at < b.at ? 1 : -1))

    // Note authors by email
    const authorIds = [...new Set((notes.data ?? []).map((n) => n.author_id).filter(Boolean))] as string[]
    const authors = new Map<string, string>()
    await Promise.all(authorIds.map(async (aid) => {
      const { data } = await db.auth.admin.getUserById(aid)
      authors.set(aid, data.user?.email ?? '')
    }))

    const open = opened.data ?? []
    const bt = backs.data ?? []
    const es = essays.data ?? []
    const detail: AdminUserDetail = {
      id,
      email: u.email ?? '',
      provider: u.app_metadata?.provider ?? 'email',
      isAdmin: !!admin.data,
      createdAt: u.created_at,
      lastSignInAt: u.last_sign_in_at ?? null,
      lastSeenAt: p.last_seen_at ?? null,
      interfaceLanguage: p.interface_language ?? null,
      aboutMe: p.about_me?.trim() || null,
      goal: p.learning_goal?.trim() || null,
      ...personaOf(p),
      birthYear: p.birth_year ?? null,
      birthMonth: p.birth_month ?? null,
      source: p.signup_source ?? null,
      languages: (langs.data ?? []).map((l) => ({ language: l.learning_language, level: l.level, active: !!l.is_active })),
      totals: {
        activeDays: new Set(days.map((d) => d.date)).size,
        fullDays: days.filter(isFull).length,
        sentencesOpened: open.filter((o) => o.last_shown_at).length,
        sentencesUnderstood: open.filter((o) => o.all_understood).length,
        backT: bt.length,
        backTAvg: avg(bt.map((b) => b.ai_score)),
        essays: es.length,
        essayAvg: avg(es.map((e) => e.ai_score)),
      },
      support: thread.data
        ? { status: thread.data.status, tag: thread.data.tag, unread: thread.data.unread_admin, messages: (messages.data ?? []).length }
        : null,
      timeline,
      notes: (notes.data ?? []).map((n): AdminNote => ({ id: n.id, body: n.body, author: authors.get(n.author_id ?? '') ?? '', created_at: n.created_at })),
    }
    return NextResponse.json(detail)
  } catch (err) {
    console.error('[admin/user] error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}

const Note = z.object({ body: z.string().trim().min(1).max(4000) })

/** Adds an admins' note about this learner */
export async function POST(request: NextRequest, { params }: Ctx) {
  try {
    const guard = await requireAdmin()
    if (guard.error) return guard.error
    const id = Id.parse((await params).id)
    const parsed = await parseBody(request, Note)
    if (parsed.error) return parsed.error
    const { data, error } = await createAdminClient().from('admin_notes')
      .insert({ user_id: id, author_id: guard.adminId, body: parsed.data.body })
      .select('id, body, created_at').single()
    if (error) throw error
    return NextResponse.json({ note: { ...data, author: '' } })
  } catch (err) {
    console.error('[admin/user] note error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
