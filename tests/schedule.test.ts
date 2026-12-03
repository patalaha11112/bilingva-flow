import { describe, expect, it } from 'vitest'
import { missingSentences, planNewDay, reportsDue } from '@/lib/schedule'

const row = (id: string, understood: boolean) => ({ sentence_id: id, all_understood: understood })

describe('a new day for the sentence set', () => {
  it('drops understood sentences and keeps the rest', () => {
    expect(planNewDay([row('a', true), row('b', false), row('c', true)])).toEqual({ roll: true, stay: ['b'] })
  })
  it('keeps the same set when nothing was understood', () => {
    expect(planNewDay([row('a', false), row('b', false)]).roll).toBe(false)
  })
  it('replaces the whole set when everything was understood', () => {
    expect(planNewDay([row('a', true), row('b', true)])).toEqual({ roll: true, stay: [] })
  })
  it('adds only the missing sentences, within today\'s limit', () => {
    expect(missingSentences(2, 5, 20)).toBe(3)
    expect(missingSentences(0, 5, 2)).toBe(2)
    expect(missingSentences(7, 5, 20)).toBe(0)
  })
})

describe('weekly report schedule', () => {
  const base = { todayComplete: false, last: 'full' as const, current: 'none' as const, interimReady: true }
  const MON = 0, WED = 2, THU = 3, SAT = 5, SUN = 6

  it('Wednesday: interim only after the day\'s tasks', () => {
    expect(reportsDue({ ...base, weekday: WED }).thisWeek).toBeNull()
    expect(reportsDue({ ...base, weekday: WED, todayComplete: true }).thisWeek).toBe('interim')
  })
  it('Thursday to Saturday: interim on any visit, but only once', () => {
    expect(reportsDue({ ...base, weekday: THU }).thisWeek).toBe('interim')
    expect(reportsDue({ ...base, weekday: SAT }).thisWeek).toBe('interim')
    expect(reportsDue({ ...base, weekday: THU, current: 'interim' }).thisWeek).toBeNull()
  })
  it('Monday and Tuesday: no interim yet', () => {
    expect(reportsDue({ ...base, weekday: MON, todayComplete: true }).thisWeek).toBeNull()
  })
  it('Sunday: the full report once the day\'s tasks are done, replacing the interim', () => {
    expect(reportsDue({ ...base, weekday: SUN }).thisWeek).toBeNull()
    expect(reportsDue({ ...base, weekday: SUN, todayComplete: true, current: 'interim' }).thisWeek).toBe('full')
    expect(reportsDue({ ...base, weekday: SUN, todayComplete: true, current: 'full' }).thisWeek).toBeNull()
  })
  it('last week gets its full report unless it has one', () => {
    expect(reportsDue({ ...base, weekday: MON, last: 'none' }).lastWeek).toBe('full')
    expect(reportsDue({ ...base, weekday: MON, last: 'interim' }).lastWeek).toBe('full')
    expect(reportsDue({ ...base, weekday: MON, last: 'full' }).lastWeek).toBeNull()
  })
  it('no interim before the database is ready for it', () => {
    expect(reportsDue({ ...base, weekday: THU, interimReady: false }).thisWeek).toBeNull()
  })
})
