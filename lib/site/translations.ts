import { CONTENT_LANGS, type ContentLang } from '@/lib/site/config'

// ============================================
// A blog article and its translations: the original (translation_of null)
// and one version per language pointing to it. Pure, tested.
// ============================================

export type VersionRow = {
  id: string
  lang: ContentLang
  status: 'draft' | 'published'
  title: string
  slug: string
  updated_at: string
  published_at: string | null
  translation_of: string | null
}

export type ArticleGroup = {
  /** The original's id: the article's identity */
  id: string
  original: VersionRow
  versions: Partial<Record<ContentLang, VersionRow>>
}

/** Groups versions under their original; a version whose original is gone stands on its own */
export function groupArticles(rows: VersionRow[]): ArticleGroup[] {
  const byId = new Map(rows.map((r) => [r.id, r]))
  const rootOf = (r: VersionRow) => (r.translation_of && byId.has(r.translation_of) ? r.translation_of : r.id)
  const groups = new Map<string, ArticleGroup>()
  for (const r of rows) {
    const root = rootOf(r)
    const original = byId.get(root)!
    const g = groups.get(root) ?? { id: root, original, versions: {} }
    g.versions[r.lang] = r
    groups.set(root, g)
  }
  // Newest activity first
  const last = (g: ArticleGroup) => Math.max(...Object.values(g.versions).map((v) => Date.parse(v!.updated_at)))
  return [...groups.values()].sort((a, b) => last(b) - last(a))
}

/** The original was saved after this translation: the translation may be out of date */
export function isOutdated(original: Pick<VersionRow, 'id' | 'updated_at'>, version: Pick<VersionRow, 'id' | 'updated_at'>): boolean {
  return original.id !== version.id && Date.parse(original.updated_at) > Date.parse(version.updated_at)
}

/** Languages without a version yet */
export function missingLangs(group: Pick<ArticleGroup, 'versions'>): ContentLang[] {
  return CONTENT_LANGS.filter((l) => !group.versions[l])
}
