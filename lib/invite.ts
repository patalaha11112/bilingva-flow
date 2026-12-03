// A learner's invite link: straight to sign-up, marked so the admin panel
// shows the friend as "invite" and who invited them (utm_campaign = their id)

export function inviteLink(userId: string): string {
  return `${location.origin}/register?utm_source=invite&utm_medium=friend&utm_campaign=${encodeURIComponent(userId)}`
}

/**
 * Shares the link with the phone's share sheet, or copies it.
 * 'shared' / 'copied' / 'cancelled' (share sheet closed) / 'failed'.
 */
export async function shareInvite(opts: { url: string; title: string; text: string }): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  if (navigator.share) {
    try {
      await navigator.share(opts)
      return 'shared'
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled'
      // Not allowed here (e.g. desktop without a share target): copy instead
    }
  }
  try {
    await navigator.clipboard.writeText(`${opts.text} ${opts.url}`)
    return 'copied'
  } catch {
    return 'failed'
  }
}
