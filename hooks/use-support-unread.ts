'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useUser } from '@/hooks/use-user'

/** Support answered and the learner hasn't read it yet (own row only, by RLS) */
export function useSupportUnread(): boolean {
  const { user } = useUser()
  const [unread, setUnread] = useState(false)
  useEffect(() => {
    if (!user) return
    createClient().from('support_threads').select('unread_user').eq('user_id', user.id).maybeSingle()
      .then(({ data }) => setUnread(!!data?.unread_user))
  }, [user])
  return unread
}
