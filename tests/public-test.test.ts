import { describe, expect, it } from 'vitest'
import { PUBLIC_TEST_LIMITS, SHARE_ID_RE, certificateNumber, newShareId, startDecision, validPair } from '@/lib/public-test'

describe('open level test limits', () => {
  it('lets a visitor start until their own daily limit', () => {
    expect(startDecision(0, 0)).toBe('ok')
    expect(startDecision(PUBLIC_TEST_LIMITS.perVisitorPerDay - 1, 0)).toBe('ok')
    expect(startDecision(PUBLIC_TEST_LIMITS.perVisitorPerDay, 0)).toBe('limit_reached')
  })

  it('stops everyone when the shared daily limit is used up', () => {
    expect(startDecision(0, 14, 15)).toBe('ok')
    expect(startDecision(0, 15, 15)).toBe('busy')
    // The visitor's own limit is reported first
    expect(startDecision(5, 15, 15)).toBe('limit_reached')
  })

  it('never tests a language through itself', () => {
    expect(validPair('es', 'en')).toBe(true)
    expect(validPair('en', 'en')).toBe(false)
    expect(validPair('pt-BR', 'ru')).toBe(true)
    expect(validPair('de', 'de')).toBe(false)
  })
})

describe('certificate ids', () => {
  it('are 10 characters without look-alikes', () => {
    for (let i = 0; i < 50; i++) {
      const id = newShareId()
      expect(SHARE_ID_RE.test(id)).toBe(true)
      expect(id).not.toMatch(/[0O1lI]/)
    }
  })

  it('show as BF-XXXXX-XXXXX', () => {
    expect(certificateNumber('abcdeFGHJK')).toBe('BF-ABCDE-FGHJK')
  })
})
