// Support conversations: shapes shared by the API and the pages

export type SupportTag = 'bug' | 'idea' | 'payment' | 'question' | 'other'
export const SUPPORT_TAGS: SupportTag[] = ['question', 'bug', 'idea', 'payment', 'other']

export interface SupportMessage {
  id: string
  author: 'user' | 'admin'
  body: string
  created_at: string
}

export interface SupportThreadSummary {
  user_id: string
  email: string
  status: 'open' | 'closed'
  tag: SupportTag | null
  last_message_at: string
  unread_admin: boolean
  /** Start of the latest message */
  preview: string
  preview_author: 'user' | 'admin'
}
