import { describe, expect, it } from 'vitest'
import { matchesAudience, scheduleAllows, type LearnerFacts } from '@/lib/campaign-audience'

const NOW = Date.parse('2026-12-10T12:00:00Z')
const learner = (over: Partial<LearnerFacts> = {}): LearnerFacts => ({
  id: 'u1', isAdmin: false, createdAt: '2026-12-01T10:00:00Z', interfaceLang: 'ru',
  learningLangs: ['es'], levels: ['A2'], activeDays: 3, lastActiveDay: '2026-12-09', source: 'direct', ...over,
})

describe('campaign audience', () => {
  it('everyone, but never admins', () => {
    expect(matchesAudience(learner(), { mode: 'all' }, NOW)).toBe(true)
    expect(matchesAudience(learner({ isAdmin: true }), { mode: 'all' }, NOW)).toBe(false)
  })
  it('chosen people only (an admin can test on themselves)', () => {
    expect(matchesAudience(learner({ isAdmin: true }), { mode: 'users', userIds: ['u1'] }, NOW)).toBe(true)
    expect(matchesAudience(learner({ id: 'u2' }), { mode: 'users', userIds: ['u1'] }, NOW)).toBe(false)
  })
  it('filters by language and level', () => {
    expect(matchesAudience(learner(), { mode: 'filter', learningLangs: ['de'] }, NOW)).toBe(false)
    expect(matchesAudience(learner(), { mode: 'filter', learningLangs: ['de', 'es'], levels: ['A2'] }, NOW)).toBe(true)
    expect(matchesAudience(learner(), { mode: 'filter', interfaceLangs: ['en'] }, NOW)).toBe(false)
  })
  it('filters by activity: active lately, or gone quiet', () => {
    expect(matchesAudience(learner(), { mode: 'filter', activeWithinDays: 3 }, NOW)).toBe(true)
    expect(matchesAudience(learner(), { mode: 'filter', inactiveForDays: 3 }, NOW)).toBe(false)
    expect(matchesAudience(learner({ lastActiveDay: null }), { mode: 'filter', inactiveForDays: 3 }, NOW)).toBe(true)
  })
  it('filters by sign-up date and source', () => {
    expect(matchesAudience(learner(), { mode: 'filter', registeredWithinDays: 7 }, NOW)).toBe(false)
    expect(matchesAudience(learner(), { mode: 'filter', registeredBeforeDays: 7 }, NOW)).toBe(true)
    expect(matchesAudience(learner(), { mode: 'filter', sources: ['instagram'] }, NOW)).toBe(false)
  })
})

describe('campaign schedule', () => {
  const day = (d: number) => new Date(NOW - d * 86_400_000).toISOString()
  const none = { shown: [], clicked: false, dismissedOnce: false }
  it('once: shown a single time', () => {
    const s = { frequency: 'once' as const, every_days: 2, max_shows: 3 }
    expect(scheduleAllows(s, none, NOW)).toBe(true)
    expect(scheduleAllows(s, { ...none, shown: [day(5)] }, NOW)).toBe(false)
  })
  it('every other day, up to the limit of shows', () => {
    const s = { frequency: 'every_n' as const, every_days: 2, max_shows: 3 }
    expect(scheduleAllows(s, { ...none, shown: [day(1)] }, NOW)).toBe(false)
    expect(scheduleAllows(s, { ...none, shown: [day(2)] }, NOW)).toBe(true)
    expect(scheduleAllows(s, { ...none, shown: [day(6), day(4), day(2)] }, NOW)).toBe(false)
  })
  it('stops once the learner took the offer', () => {
    const s = { frequency: 'daily' as const, every_days: 1, max_shows: 10 }
    expect(scheduleAllows(s, { ...none, shown: [day(3)], clicked: true }, NOW)).toBe(false)
    expect(scheduleAllows(s, { ...none, shown: [day(1)] }, NOW)).toBe(true)
  })
})
