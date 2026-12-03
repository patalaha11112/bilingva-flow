'use client'

import { useState } from 'react'
import { Search } from 'lucide-react'
import { useT } from '@/hooks/use-t'
import { useAdminStats } from '@/hooks/use-admin-stats'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminTitle } from '@/components/admin/shell'
import { UsersList } from '@/components/admin/users'

/** Every user, most recently active first; search by email */
export default function AdminUsersPage() {
  const { t } = useT()
  const stats = useAdminStats()
  const [query, setQuery] = useState('')
  const ui = t.admin

  const users = stats && stats !== 'error'
    ? stats.users.filter((u) => u.email.toLowerCase().includes(query.trim().toLowerCase()))
    : []

  return (
    <>
      <AdminTitle>{ui.nav.users}{stats && stats !== 'error' && <span className="ml-2 text-lg font-normal text-muted-foreground">{stats.users.length}</span>}</AdminTitle>
      <label className="mb-4 flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-3 lg:max-w-sm">
        <Search className="h-4 w-4 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={ui.search}
          className="h-full flex-1 bg-transparent text-[15px] outline-none"
        />
      </label>
      {stats === null && <Skeleton className="h-80 rounded-2xl" />}
      {stats === 'error' && <p className="py-16 text-center text-sm text-muted-foreground">{ui.loadError}</p>}
      {stats && stats !== 'error' && (users.length ? <UsersList users={users} /> : <p className="py-16 text-center text-sm text-muted-foreground">{ui.noMatches}</p>)}
    </>
  )
}
