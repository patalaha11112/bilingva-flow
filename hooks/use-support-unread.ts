'use client'

import { useSupportLive } from '@/components/support-live'

/** Support answered and the learner hasn't read it yet (kept live by SupportLive) */
export function useSupportUnread(): boolean {
  return useSupportLive().unread
}
