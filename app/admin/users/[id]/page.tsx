'use client'

import { use, useEffect, useState } from 'react'
import Link from 'next/link'
import { BookOpen, CalendarCheck, ChevronLeft, ClipboardCheck, FileText, MessageCircle, Repeat2, Sparkles, UserPlus } from 'lucide-react'
import { useT } from '@/hooks/use-t'
import { getInterfaceLanguage, getLearningLanguage, type InterfaceLang, type LearningLang } from '@/lib/languages'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminTitle, useAdminDate } from '@/components/admin/shell'
import { LanguageChips } from '@/components/admin/users'
import type { AdminNote, AdminUserDetail, TimelineEvent } from '@/types/admin-user'

/** One user: profile and source, totals, history, admins' notes, support */
export default function AdminUserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { t } = useT()
  const [data, setData] = useState<AdminUserDetail | null | 'error'>(null)
  const ui = t.admin.detail

  useEffect(() => {
    fetch(`/api/admin/users/${id}`)
      .then(async (res) => setData(res.ok ? await res.json() as AdminUserDetail : 'error'))
      .catch(() => setData('error'))
  }, [id])

  return (
    <>
      <Link href="/admin/users" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" /> {ui.back}
      </Link>
      {data === null && <Skeleton className="h-96 rounded-2xl" />}
      {data === 'error' && <p className="py-16 text-center text-sm text-muted-foreground">{ui.notFound}</p>}
      {data && data !== 'error' && <Detail user={data} onNote={(note) => setData({ ...data, notes: [note, ...data.notes] })} />}
    </>
  )
}

function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <div>
        <h2 className="text-[17px] font-semibold">{title}</h2>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  )
}

function Detail({ user: u, onNote }: { user: AdminUserDetail; onNote: (n: AdminNote) => void }) {
  const { t, locale } = useT()
  const date = useAdminDate()
  const ui = t.admin.detail
  const persona = t.settings.persona
  const born = u.birthYear
    ? (u.birthMonth ? new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(u.birthYear, u.birthMonth - 1, 1)) : String(u.birthYear))
    : null
  const a = t.admin
  const src = u.source
  const sourceText = !src ? a.sourceUnknown
    : [src.utm_source, src.utm_medium, src.utm_campaign].filter(Boolean).join(' / ') || src.referrer || a.sourceDirect

  const rows: [string, React.ReactNode][] = [
    [a.user.registered, date(u.createdAt, true)],
    [a.user.lastSeen, date(u.lastSeenAt, true)],
    [a.user.lastSignIn, date(u.lastSignInAt, true)],
    [ui.source, <span key="s" className="break-all">{sourceText}{src?.landing ? <span className="text-muted-foreground"> · {src.landing}</span> : null}</span>],
    [ui.interface, u.interfaceLanguage ? getInterfaceLanguage(u.interfaceLanguage as InterfaceLang).nativeName : '—'],
    [persona.gender, u.gender === 'female' ? persona.female : u.gender === 'male' ? persona.male : '—'],
    [ui.age, u.age !== null ? <span key="a">{u.age}<span className="text-muted-foreground"> · {born}</span></span> : '—'],
  ]
  const tot = u.totals
  const totals: [string | number, string][] = [
    [tot.activeDays, a.user.activeDays],
    [tot.fullDays, a.user.fullDays],
    [`${tot.sentencesUnderstood}/${tot.sentencesOpened}`, a.user.sentences],
    [tot.backT, a.user.backT],
    [tot.essays, a.user.essays],
  ]

  return (
    <>
      <AdminTitle>
        <span className="break-all">{u.email}</span>
      </AdminTitle>
      <div className="mb-5 -mt-3 flex flex-wrap items-center gap-2">
        {u.isAdmin && <span className="rounded-full bg-primary/12 px-2 py-0.5 text-xs font-semibold text-primary">{a.user.admin}</span>}
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{u.provider}</span>
        <LanguageChips languages={u.languages} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-6">
        <div className="space-y-4 lg:space-y-6">
          <Card title={ui.profile}>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              {rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></div>)}
            </dl>
            <div className="space-y-1 border-t border-border/60 pt-3">
              <p className="text-[13px] font-semibold">{ui.aboutMe}</p>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/85">{u.aboutMe ?? <span className="text-muted-foreground">{ui.noAboutMe}</span>}</p>
            </div>
            <div className="space-y-1 border-t border-border/60 pt-3">
              <p className="text-[13px] font-semibold">{ui.goal}</p>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/85">{u.goal ?? <span className="text-muted-foreground">{ui.noAboutMe}</span>}</p>
            </div>
          </Card>

          <Card title={ui.totals}>
            <div className="grid grid-cols-5 gap-1 text-center">
              {totals.map(([n, label]) => (
                <div key={label}>
                  <p className="text-lg font-bold tabular-nums">{n}</p>
                  <p className="text-[11px] leading-tight text-muted-foreground">{label}</p>
                </div>
              ))}
            </div>
            {(tot.backTAvg !== null || tot.essayAvg !== null) && (
              <p className="text-xs text-muted-foreground">{a.user.averages(tot.backTAvg ?? '—', tot.essayAvg ?? '—')}</p>
            )}
          </Card>

          <Card title={ui.support}>
            {u.support ? (
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm">
                  {u.support.status === 'open' ? a.inbox.open : a.inbox.closed} · {ui.messages(u.support.messages)}
                  {u.support.tag && <span className="text-muted-foreground"> · {a.inbox.tags[u.support.tag as keyof typeof a.inbox.tags]}</span>}
                </p>
                <Button asChild size="sm" variant="outline"><Link href={`/admin/support?u=${u.id}`}>{ui.openThread}</Link></Button>
              </div>
            ) : <p className="text-sm text-muted-foreground">{ui.noSupport}</p>}
          </Card>

          <Notes userId={u.id} notes={u.notes} onNote={onNote} />
        </div>

        <Card title={ui.timeline}>
          <Timeline events={u.timeline} />
        </Card>
      </div>
    </>
  )
}

function Notes({ userId, notes, onNote }: { userId: string; notes: AdminNote[]; onNote: (n: AdminNote) => void }) {
  const { t } = useT()
  const date = useAdminDate()
  const ui = t.admin.detail
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)

  const add = async () => {
    if (!text.trim()) return
    setSaving(true)
    const res = await fetch(`/api/admin/users/${userId}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: text }),
    }).catch(() => null)
    setSaving(false)
    if (res?.ok) {
      const { note } = await res.json() as { note: AdminNote }
      onNote({ ...note, author: t.admin.inbox.you })
      setText('')
    }
  }

  return (
    <Card title={ui.notes} hint={ui.notesHint}>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={ui.notePlaceholder}
        rows={2}
        className="w-full resize-y rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
      />
      <Button size="sm" onClick={add} disabled={!text.trim() || saving}>{ui.addNote}</Button>
      {notes.length === 0 && <p className="text-sm text-muted-foreground">{ui.noNotes}</p>}
      {notes.map((n) => (
        <div key={n.id} className="space-y-0.5 border-t border-border/60 pt-2.5">
          <p className="whitespace-pre-wrap text-sm">{n.body}</p>
          <p className="text-xs text-muted-foreground">{date(n.created_at, true)}{n.author && ` · ${n.author}`}</p>
        </div>
      ))}
    </Card>
  )
}

const ICONS = {
  registered: UserPlus, level_test: ClipboardCheck, day: CalendarCheck, essay: FileText,
  back_t: Repeat2, report: Sparkles, support: MessageCircle,
} as const

function Timeline({ events }: { events: TimelineEvent[] }) {
  const { t } = useT()
  const date = useAdminDate()
  const ev = t.admin.detail.ev
  const score = (n: number | null) => (n === null ? '—' : String(n))
  const lang = (code: string) => getLearningLanguage(code as LearningLang)?.flag ?? code

  const describe = (e: TimelineEvent): [string, string?] => {
    switch (e.kind) {
      case 'registered': return [ev.registered]
      case 'level_test': return [ev.levelTest(lang(e.language), e.level)]
      case 'day': return [ev.day(e.sentences), [e.backT && ev.dayBackT, e.essay && ev.dayEssay, e.full && ev.dayFull].filter(Boolean).join(' · ') || undefined]
      case 'essay': return [`${ev.essay(score(e.score), e.words)}${e.bonus ? ` · ${ev.bonus}` : ''}`, e.topic]
      case 'back_t': return [ev.backT(score(e.score)), e.text]
      case 'report': return [ev.report(e.interim, e.level ?? '—')]
      case 'support': return [e.author === 'user' ? ev.supportUser : ev.supportAdmin, e.text]
    }
  }

  return (
    <ol className="space-y-0">
      {events.map((e, i) => {
        const Icon = ICONS[e.kind] ?? BookOpen
        const [title, sub] = describe(e)
        return (
          <li key={i} className="flex gap-3 border-t border-border/50 py-2.5 first:border-t-0">
            <Icon className="mt-0.5 h-4 w-4 flex-shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="text-sm">{title}</p>
              {sub && <p className="truncate text-xs text-muted-foreground">{sub}</p>}
            </div>
            <time className="whitespace-nowrap text-xs text-muted-foreground">{date(e.kind === 'day' ? e.at.slice(0, 10) : e.at, e.kind !== 'day')}</time>
          </li>
        )
      })}
    </ol>
  )
}
