import { describe, expect, it } from 'vitest'
import { groupArticles, isOutdated, missingLangs, type VersionRow } from '@/lib/site/translations'

const row = (id: string, lang: VersionRow['lang'], translation_of: string | null, updated_at: string): VersionRow => ({
  id, lang, translation_of, updated_at, status: 'published', title: id, slug: id, published_at: updated_at,
})

describe('blog translations', () => {
  it('shows an article once, with all its languages', () => {
    const groups = groupArticles([
      row('en1', 'en', null, '2026-12-01T10:00:00Z'),
      row('es1', 'es', 'en1', '2026-12-02T10:00:00Z'),
      row('en2', 'en', null, '2026-12-03T10:00:00Z'),
    ])
    expect(groups.map((g) => g.id)).toEqual(['en2', 'en1'])
    expect(Object.keys(groups[1].versions).sort()).toEqual(['en', 'es'])
    expect(missingLangs(groups[1])).toEqual(['ru', 'de'])
  })

  it('keeps a translation whose original was deleted as its own article', () => {
    const groups = groupArticles([row('es1', 'es', 'gone', '2026-12-02T10:00:00Z')])
    expect(groups).toHaveLength(1)
    expect(groups[0].original.id).toBe('es1')
  })

  it('marks a translation as outdated when the original changed after it', () => {
    const en = row('en1', 'en', null, '2026-12-05T10:00:00Z')
    expect(isOutdated(en, row('es1', 'es', 'en1', '2026-12-02T10:00:00Z'))).toBe(true)
    expect(isOutdated(en, row('es1', 'es', 'en1', '2026-12-06T10:00:00Z'))).toBe(false)
    expect(isOutdated(en, en)).toBe(false)
  })
})
