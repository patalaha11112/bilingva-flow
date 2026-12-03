import { describe, expect, it } from 'vitest'
import { errorFingerprint, isNoise, normalizeMessage, normalizePath } from '@/lib/errors'

describe('error grouping', () => {
  it('treats the same error with other ids and numbers as one', () => {
    const a = errorFingerprint('client', 'api', 'Request failed: 502 for 3f2b1c9e-1111-4a2b-9c3d-123456789abc', '/admin/users/3f2b1c9e-1111-4a2b-9c3d-123456789abc')
    const b = errorFingerprint('client', 'api', 'Request failed: 503 for 9a9a9a9a-2222-4b2b-8c3d-abcdefabcdef', '/admin/users/9a9a9a9a-2222-4b2b-8c3d-abcdefabcdef')
    expect(a).toBe(b)
  })

  it('keeps different errors and places apart', () => {
    expect(errorFingerprint('client', 'js', 'x is undefined', '/essay')).not.toBe(errorFingerprint('client', 'js', 'y is undefined', '/essay'))
    expect(errorFingerprint('client', 'js', 'x is undefined', '/essay')).not.toBe(errorFingerprint('client', 'js', 'x is undefined', '/back-t'))
  })

  it('normalizes messages and paths', () => {
    expect(normalizeMessage('Cannot read "title" of 42')).toBe('Cannot read <s> of <n>')
    expect(normalizePath('/en/blog/post?x=1')).toBe('/en/blog/post')
  })

  it('ignores browser noise and extensions', () => {
    expect(isNoise('ResizeObserver loop completed with undelivered notifications.')).toBe(true)
    expect(isNoise('Script error.')).toBe(true)
    expect(isNoise('boom', 'at chrome-extension://abc/content.js:1:1')).toBe(true)
    expect(isNoise('Cannot read properties of undefined')).toBe(false)
  })
})

describe('browser names', () => {
  it('says which browser and system', async () => {
    const { shortUserAgent } = await import('@/lib/errors')
    expect(shortUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36')).toBe('Chrome · Android')
    expect(shortUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1')).toBe('Safari · iPhone')
    expect(shortUserAgent(null)).toBe('')
  })
})
