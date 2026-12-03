'use client'

import Link from 'next/link'
import { useT } from '@/hooks/use-t'
import { getLearningLanguage, type LearningLang } from '@/lib/languages'
import { cn } from '@/lib/utils'
import { useAdminDate } from '@/components/admin/shell'
import type { AdminUserRow } from '@/types/admin-stats'

const flag = (code: string) => getLearningLanguage(code as LearningLang)?.flag ?? code

export function LanguageChips({ languages }: { languages: AdminUserRow['languages'] }) {
  return (
    <span className="flex flex-wrap gap-1">
      {languages.map((l) => (
        <span key={l.language} className={cn('whitespace-nowrap rounded-full border px-1.5 py-0.5 text-xs', l.active ? 'border-primary/40 bg-primary/[0.06] font-medium' : 'border-border text-muted-foreground')}>
          {flag(l.language)} {l.level}
        </span>
      ))}
    </span>
  )
}

export function useSourceName() {
  const { t } = useT()
  return (source: string | null) => source === null ? t.admin.sourceUnknown : source === 'direct' ? t.admin.sourceDirect : source
}

/** Desktop: a table; phone: cards. Rows open the user's page. */
export function UsersList({ users }: { users: AdminUserRow[] }) {
  return (
    <>
      <div className="hidden lg:block"><UsersTable users={users} /></div>
      <div className="space-y-3 lg:hidden">{users.map((u) => <UserCard key={u.id} user={u} />)}</div>
    </>
  )
}

function UsersTable({ users }: { users: AdminUserRow[] }) {
  const { t } = useT()
  const date = useAdminDate()
  const sourceName = useSourceName()
  const c = t.admin.col
  const avg = (u: AdminUserRow) => [u.backTAvg, u.essayAvg].map((x) => x ?? '—').join(' / ')

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <table className="w-full text-sm">
        <thead className="border-b border-border bg-muted/40 text-left text-xs text-muted-foreground">
          <tr>
            {[c.user, c.languages, c.source, c.registered, c.lastSeen, c.lastActive].map((h) => <th key={h} className="px-3 py-2.5 font-medium">{h}</th>)}
            {[c.days, c.full, c.backT, c.essays, c.avg].map((h) => <th key={h} className="px-3 py-2.5 text-right font-medium">{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className="border-b border-border/60 last:border-0 hover:bg-accent/50">
              <td className="max-w-[240px] px-3 py-2.5">
                <Link href={`/admin/users/${u.id}`} className="block truncate font-medium hover:text-primary">{u.email}</Link>
                {u.isAdmin && <span className="text-[11px] font-semibold text-primary">{t.admin.user.admin}</span>}
              </td>
              <td className="px-3 py-2.5"><LanguageChips languages={u.languages} /></td>
              <td className="px-3 py-2.5 text-muted-foreground">{sourceName(u.source)}</td>
              <td className="whitespace-nowrap px-3 py-2.5">{date(u.createdAt)}</td>
              <td className="whitespace-nowrap px-3 py-2.5">{date(u.lastSeenAt, true)}</td>
              <td className="whitespace-nowrap px-3 py-2.5">{date(u.lastActiveDay)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{u.activeDays}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{u.fullDays}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{u.backTDone}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{u.essays}</td>
              <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-muted-foreground">{avg(u)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function UserCard({ user: u }: { user: AdminUserRow }) {
  const { t } = useT()
  const date = useAdminDate()
  const sourceName = useSourceName()
  const ui = t.admin
  const numbers: [string | number, string][] = [
    [u.activeDays, ui.user.activeDays],
    [u.fullDays, ui.user.fullDays],
    [`${u.sentencesUnderstood}/${u.sentencesOpened}`, ui.user.sentences],
    [u.backTDone, ui.user.backT],
    [u.essays, ui.user.essays],
  ]
  return (
    <Link href={`/admin/users/${u.id}`} className="block space-y-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:bg-accent/40">
      <div className="flex flex-wrap items-center gap-1.5">
        <p className="mr-1 min-w-0 truncate text-[15px] font-semibold">{u.email}</p>
        {u.isAdmin && <span className="rounded-full bg-primary/12 px-2 py-0.5 text-[11px] font-semibold text-primary">{ui.user.admin}</span>}
        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">{sourceName(u.source)}</span>
      </div>
      <LanguageChips languages={u.languages} />
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[13px]">
        <dt className="text-muted-foreground">{ui.user.registered}</dt><dd>{date(u.createdAt)}</dd>
        <dt className="text-muted-foreground">{ui.user.lastSeen}</dt><dd>{date(u.lastSeenAt, true)}</dd>
        <dt className="text-muted-foreground">{ui.user.lastActive}</dt><dd>{date(u.lastActiveDay)}</dd>
      </dl>
      <div className="grid grid-cols-5 gap-1 border-t border-border/60 pt-3 text-center">
        {numbers.map(([n, label]) => (
          <div key={label}>
            <p className="text-base font-bold tabular-nums">{n}</p>
            <p className="text-[10px] leading-tight text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>
    </Link>
  )
}
