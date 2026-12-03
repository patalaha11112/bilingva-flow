// Support conversations: shapes shared by the API and the pages

export type SupportTag = 'bug' | 'idea' | 'payment' | 'question' | 'other'
export const SUPPORT_TAGS: SupportTag[] = ['question', 'bug', 'idea', 'payment', 'other']

export interface SupportMessage {
  id: string
  author: 'user' | 'admin'
  body: string
  /** Signed links to the attached screenshots (valid for an hour) */
  images: string[]
  created_at: string
}

/** Screenshots per message, and the size the app shrinks them to */
export const SUPPORT_MAX_IMAGES = 3
export const SUPPORT_IMAGE_MAX_SIDE = 1600
/** The original file, checked in the browser before shrinking */
export const SUPPORT_ORIGINAL_MAX_BYTES = 20 * 1024 * 1024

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
  /** Learner messages since the team's last answer */
  unread_count: number
}
