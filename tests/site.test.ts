import { describe, expect, it } from 'vitest'
import { parseBlocks, readingMinutes, safeHref } from '@/lib/site/markdown'
import { mergeContent, pageDefaults, pageKeys, SITE_PAGES } from '@/lib/site/pages'
import { isSitePath, slugify, SLUG_RE, PAGE_KEYS } from '@/lib/site/config'

describe('blog markdown', () => {
  it('splits headings, paragraphs, lists and quotes', () => {
    const blocks = parseBlocks('## Title\n\nFirst line\nsame paragraph\n\n- one\n- two\n\n1. a\n2. b\n\n> quote\n### Sub')
    expect(blocks).toEqual([
      { type: 'h2', text: 'Title' },
      { type: 'p', text: 'First line same paragraph' },
      { type: 'ul', items: ['one', 'two'] },
      { type: 'ol', items: ['a', 'b'] },
      { type: 'quote', text: 'quote' },
      { type: 'h3', text: 'Sub' },
    ])
  })

  it('lets through only safe links', () => {
    expect(safeHref('https://example.com')).toBe('https://example.com')
    expect(safeHref('/en/blog')).toBe('/en/blog')
    expect(safeHref('mailto:a@b.c')).toBe('mailto:a@b.c')
    expect(safeHref('javascript:alert(1)')).toBeNull()
    expect(safeHref('//evil.com')).toBeNull()
    expect(safeHref('data:text/html,x')).toBeNull()
  })

  it('counts reading time from about 200 words a minute', () => {
    expect(readingMinutes('word '.repeat(10))).toBe(1)
    expect(readingMinutes('word '.repeat(1000))).toBe(5)
  })
})

describe('page texts', () => {
  it('falls back field by field: own language, then English, then the built-in text', () => {
    const page = 'home'
    const c = mergeContent(page, { en: { 'hero.title': 'EN title', 'hero.subtitle': 'EN sub' }, es: { 'hero.title': 'Título' } }, 'es')
    expect(c['hero.title']).toBe('Título')
    expect(c['hero.subtitle']).toBe('EN sub')
    expect(c['hero.button']).toBe(pageDefaults(page)['hero.button'])
  })

  it('ignores empty saved texts and unknown fields', () => {
    const c = mergeContent('about', { en: { 'hero.title': '  ', 'nope': 'x' } }, 'en')
    expect(c['hero.title']).toBe(pageDefaults('about')['hero.title'])
    expect('nope' in c).toBe(false)
  })

  it('every page has unique field keys and starting texts', () => {
    for (const page of PAGE_KEYS) {
      const keys = pageKeys(page)
      expect(new Set(keys).size).toBe(keys.length)
      for (const s of SITE_PAGES[page]) for (const f of s.fields) {
        if (f.kind !== 'email') expect(f.value.trim().length, `${page}.${f.key}`).toBeGreaterThan(0)
      }
    }
  })
})

describe('site addresses', () => {
  it('knows which paths are the public site', () => {
    expect(isSitePath('/en')).toBe(true)
    expect(isSitePath('/en/blog/x')).toBe(true)
    expect(isSitePath('/es/about')).toBe(true)
    expect(isSitePath('/')).toBe(false)
    expect(isSitePath('/essay')).toBe(false)
    expect(isSitePath('/english')).toBe(false)
  })

  it('makes clean slugs', () => {
    expect(slugify('Why Back-Translation Works!')).toBe('why-back-translation-works')
    expect(slugify('  Cómo aprender español  ')).toBe('como-aprender-espanol')
    expect(SLUG_RE.test(slugify('Über Größe & Maß'))).toBe(true)
  })
})

describe('inline markdown', () => {
  it('keeps a link working inside bold text', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { createElement, Fragment } = await import('react')
    const { renderInline } = await import('@/lib/site/markdown')
    const html = renderToStaticMarkup(createElement(Fragment, null, ...renderInline('Go: **[Take the test →](/en/level-test)** now, *really*')))
    expect(html).toBe('Go: <strong><a href="/en/level-test">Take the test →</a></strong> now, <em>really</em>')
  })

  it('drops unsafe links but keeps their text', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { createElement, Fragment } = await import('react')
    const { renderInline } = await import('@/lib/site/markdown')
    expect(renderToStaticMarkup(createElement(Fragment, null, ...renderInline('[x](javascript:alert(1))')))).not.toContain('href')
  })
})
