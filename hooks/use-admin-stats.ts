'use client'

import { useEffect, useState } from 'react'
import type { AdminStats } from '@/types/admin-stats'

/** Admin stats (overview and users list); null while loading, 'error' when it failed */
export function useAdminStats() {
  const [stats, setStats] = useState<AdminStats | null | 'error'>(null)
  useEffect(() => {
    fetch('/api/admin/stats')
      .then(async (res) => setStats(res.ok ? await res.json() as AdminStats : 'error'))
      .catch(() => setStats('error'))
  }, [])
  return stats
}
