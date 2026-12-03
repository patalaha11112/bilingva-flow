import { Fragment, type ReactNode } from 'react'

// ============================================
// A small Markdown reader for blog posts. It builds React elements (never raw
// HTML), so a post can't inject scripts. Supported:
//   ## Heading, ### Subheading, paragraphs (empty line between them),
//   - list / 1. list, > quote, **bold**, *italic*, `code`, [text](https://…)
// ============================================

export type Block =
  | { type: 'h2' | 'h3' | 'p' | 'quote'; text: string }
  | { type: 'ul' | 'ol'; items: string[] }

/** Splits Markdown into blocks (pure, tested) */
export function parseBlocks(md: string): Block[] {
  const blocks: Block[] = []
  let para: string[] = []
  let list: { type: 'ul' | 'ol'; items: string[] } | null = null
  let quote: string[] = []

  const flush = () => {
    if (para.length) blocks.push({ type: 'p', text: para.join(' ') })
    if (list) blocks.push(list)
    if (quote.length) blocks.push({ type: 'quote', text: quote.join(' ') })
    para = []
    list = null
    quote = []
  }

  for (const raw of md.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim()
    if (!line) { flush(); continue }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line)
    if (heading) {
      flush()
      blocks.push({ type: heading[1].length === 3 ? 'h3' : 'h2', text: heading[2] })
      continue
    }
    const ul = /^[-*]\s+(.*)$/.exec(line)
    const ol = /^\d+[.)]\s+(.*)$/.exec(line)
    if (ul || ol) {
      const type = ul ? 'ul' : 'ol'
      if (!list || list.type !== type) { flush(); list = { type, items: [] } }
      list.items.push((ul ?? ol)![1])
      continue
    }
    const q = /^>\s?(.*)$/.exec(line)
    if (q) {
      if (!quote.length) flush()
      quote.push(q[1])
      continue
    }
    if (list || quote.length) flush()
    para.push(line)
  }
  flush()
  return blocks
}

/** Links a post may use: web pages, email, our own pages */
export function safeHref(url: string): string | null {
  const u = url.trim()
  if (/^https?:\/\//i.test(u) || /^mailto:/i.test(u)) return u
  if (u.startsWith('/') && !u.startsWith('//')) return u
  if (u.startsWith('#')) return u
  return null
}

// Bold first, so **[a link](…)** is bold with a working link inside
const INLINE = /(\*\*(?:(?!\*\*).)+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\)|\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g

/** Bold, italic, code and links inside one block */
export function renderInline(text: string): ReactNode[] {
  return text.split(INLINE).filter(Boolean).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={i}>{renderInline(part.slice(2, -2))}</strong>
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) return <code key={i}>{part.slice(1, -1)}</code>
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part)
    if (link) {
      const href = safeHref(link[2])
      if (!href) return <Fragment key={i}>{link[1]}</Fragment>
      const external = /^https?:/i.test(href)
      return <a key={i} href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{link[1]}</a>
    }
    if ((part.startsWith('*') && part.endsWith('*')) || (part.startsWith('_') && part.endsWith('_'))) {
      if (part.length > 2) return <em key={i}>{renderInline(part.slice(1, -1))}</em>
    }
    return <Fragment key={i}>{part}</Fragment>
  })
}

/** A whole post body, styled by the `.prose-site` class */
export function Markdown({ source }: { source: string }) {
  return (
    <div className="prose-site">
      {parseBlocks(source).map((b, i) => {
        switch (b.type) {
          case 'h2': return <h2 key={i}>{renderInline(b.text)}</h2>
          case 'h3': return <h3 key={i}>{renderInline(b.text)}</h3>
          case 'quote': return <blockquote key={i}>{renderInline(b.text)}</blockquote>
          case 'ul': return <ul key={i}>{b.items.map((it, j) => <li key={j}>{renderInline(it)}</li>)}</ul>
          case 'ol': return <ol key={i}>{b.items.map((it, j) => <li key={j}>{renderInline(it)}</li>)}</ol>
          default: return <p key={i}>{renderInline(b.text)}</p>
        }
      })}
    </div>
  )
}

/** "5 min read": about 200 words a minute */
export function readingMinutes(md: string): number {
  return Math.max(1, Math.round(md.split(/\s+/).filter(Boolean).length / 200))
}
