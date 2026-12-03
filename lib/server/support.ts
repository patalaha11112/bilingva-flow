import { randomUUID } from 'node:crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import { SUPPORT_MAX_IMAGES, type SupportMessage } from '@/types/support'

// ============================================
// Support conversations: one thread per learner. Written with the service
// role; learners read their own thread through the API. Screenshots live in
// the private "support" bucket under <learner id>/ and are shown through
// signed links.
// ============================================

export const SUPPORT_MAX_CHARS = 4000
/** Messages a learner can send a day (spam guard) */
export const SUPPORT_PER_DAY = 20
/** After the app has shrunk it; the bucket itself allows 5 MB */
export const SUPPORT_IMAGE_MAX_BYTES = 2 * 1024 * 1024
/** Learner uploads: a day, and all kept for one learner */
export const SUPPORT_UPLOADS_PER_DAY = 30
export const SUPPORT_STORAGE_PER_USER = 50 * 1024 * 1024
const IMAGE_TYPES: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' }
const BUCKET = 'support'
const LINK_SECONDS = 3600

type Row = { id: string; author: 'user' | 'admin'; body: string; attachments: string[] | null; created_at: string }

export async function loadMessages(userId: string): Promise<SupportMessage[]> {
  const db = createAdminClient()
  const select = (fields: string) => db.from('support_messages').select(fields)
    .eq('user_id', userId).order('created_at', { ascending: true }).limit(500)
  let { data, error } = await select('id, author, body, attachments, created_at')
  // Before migration 20261203170000_support_live there are no attachments
  if (error && /attachments/.test(error.message)) ({ data, error } = await select('id, author, body, created_at'))
  if (error) throw error
  const rows = (data ?? []) as unknown as Row[]
  const paths = rows.flatMap((r) => r.attachments ?? [])
  const links = new Map<string, string>()
  if (paths.length) {
    const { data: signed } = await db.storage.from(BUCKET).createSignedUrls(paths, LINK_SECONDS)
    for (const s of signed ?? []) if (s.path && s.signedUrl) links.set(s.path, s.signedUrl)
  }
  return rows.map((r) => ({
    id: r.id, author: r.author, body: r.body, created_at: r.created_at,
    images: (r.attachments ?? []).map((p) => links.get(p)).filter((u): u is string => !!u),
  }))
}

/** Keeps only this learner's own uploads, at most SUPPORT_MAX_IMAGES */
export function ownAttachments(userId: string, paths: string[] | undefined): string[] {
  return (paths ?? []).filter((p) => p.startsWith(`${userId}/`) && !p.includes('..')).slice(0, SUPPORT_MAX_IMAGES)
}

/** Adds a message; a learner's message reopens the thread and is unread for admins, an admin's for the learner */
export async function addMessage(userId: string, author: 'user' | 'admin', body: string, attachments: string[] = [], adminId?: string) {
  const db = createAdminClient()
  const now = new Date().toISOString()
  const { error: threadError } = await db.from('support_threads').upsert({
    user_id: userId,
    last_message_at: now,
    ...(author === 'user' ? { unread_admin: true, status: 'open' } : { unread_user: true }),
  }, { onConflict: 'user_id' })
  if (threadError) throw threadError
  const { error } = await db.from('support_messages')
    .insert({ user_id: userId, author, admin_id: adminId ?? null, body, ...(attachments.length ? { attachments } : {}) })
  if (error) throw error
}

type UploadError = 'type' | 'size' | 'limit' | 'storage' | 'failed'

/**
 * Stores one screenshot for this learner's conversation; returns its path, or
 * an error code. `byAdmin` skips the learner's daily and storage limits.
 */
export async function uploadImage(userId: string, file: File, byAdmin = false): Promise<{ path: string } | { error: UploadError }> {
  const ext = IMAGE_TYPES[file.type]
  if (!ext) return { error: 'type' }
  if (file.size > SUPPORT_IMAGE_MAX_BYTES) return { error: 'size' }
  if (!byAdmin) {
    const { data: kept } = await createAdminClient().storage.from(BUCKET)
      .list(userId, { limit: 1000, sortBy: { column: 'created_at', order: 'desc' } })
    const files = kept ?? []
    const dayAgo = Date.now() - 86_400_000
    if (files.filter((f) => f.created_at && Date.parse(f.created_at) > dayAgo).length >= SUPPORT_UPLOADS_PER_DAY) return { error: 'limit' }
    const used = files.reduce((sum, f) => sum + Number((f.metadata as { size?: number } | null)?.size ?? 0), 0)
    if (used + file.size > SUPPORT_STORAGE_PER_USER) return { error: 'storage' }
  }
  const path = `${userId}/${randomUUID()}.${ext}`
  const { error } = await createAdminClient().storage.from(BUCKET)
    .upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type })
  if (error) {
    console.error('[support] upload error:', error.message)
    return { error: 'failed' }
  }
  return { path }
}

export async function markRead(userId: string, side: 'user' | 'admin') {
  await createAdminClient().from('support_threads')
    .update(side === 'user' ? { unread_user: false } : { unread_admin: false })
    .eq('user_id', userId)
}

/** Messages this learner sent in the last 24 hours */
export async function sentLastDay(userId: string) {
  const { count } = await createAdminClient().from('support_messages')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId).eq('author', 'user')
    .gte('created_at', new Date(Date.now() - 86_400_000).toISOString())
  return count ?? 0
}
