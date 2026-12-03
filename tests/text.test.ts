import { describe, expect, it } from 'vitest'
import { matchWords, tokenize } from '@/lib/word-diff'
import { splitExample } from '@/lib/focus'
import { isAssignedPhrase } from '@/lib/server/essay-review'
import { ownAttachments } from '@/lib/server/support'

describe('round-trip word highlight', () => {
  const diff = (a: string, b: string) => matchWords(tokenize(a), tokenize(b))
  it('ignores case and punctuation', () => {
    expect(diff('Yo no voy al trabajo hoy', 'yo no voy al trabajo hoy.').a.every(Boolean)).toBe(true)
  })
  it('marks a missing accent as different (si ≠ sí)', () => {
    expect(diff('si voy', 'Sí, voy enseguida.').a).toEqual([false, true])
  })
  it('marks the original words the attempt left out', () => {
    expect(diff('si voy', 'Sí, voy enseguida.').b.filter((x) => !x).length).toBeGreaterThan(0)
  })
})

describe('essay: assigned words are never "improved" away', () => {
  it('matches an assigned word whatever the case or punctuation', () => {
    expect(isAssignedPhrase('¿Quieres venir', ['¿Quieres venir', 'enseguida'])).toBe(true)
    expect(isAssignedPhrase('Enseguida.', ['enseguida'])).toBe(true)
  })
  it('lets other phrases through', () => {
    expect(isAssignedPhrase('Mi esposa no lee el periódico', ['el periódico'])).toBe(false)
  })
})

describe('focus examples', () => {
  it('uses the separate mistake when there is one', () => {
    expect(splitExample({ example: 'Mi mujer y yo', mistake: 'Yo y mi mujer' })).toEqual({ wrong: 'Yo y mi mujer', right: 'Mi mujer y yo' })
  })
  it('splits older "wrong → right" examples', () => {
    expect(splitExample({ example: 'yo lee → yo leo' })).toEqual({ wrong: 'yo lee', right: 'yo leo' })
  })
})

describe('support screenshots', () => {
  const me = '3b3415e6-fa24-44fc-8a0d-de4349553809'
  it('keeps only the learner\'s own files, at most three', () => {
    expect(ownAttachments(me, [`${me}/a.webp`, 'someone-else/b.webp', `${me}/../x.webp`, `${me}/c.webp`, `${me}/d.webp`, `${me}/e.webp`]))
      .toEqual([`${me}/a.webp`, `${me}/c.webp`, `${me}/d.webp`])
  })
})
