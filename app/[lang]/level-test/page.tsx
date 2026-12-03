import { PublicLevelTest } from '@/components/site/public-test'
import { getPageContent } from '@/lib/server/site'
import { siteMetadata } from '@/lib/site/meta'
import { siteLang } from '@/lib/site/params'
import type { Metadata } from 'next'

type Props = { params: Promise<{ lang: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = await siteLang(params)
  const c = await getPageContent('test', lang)
  return siteMetadata({ lang, path: ['level-test'], title: c['seo.title'], description: c['seo.description'] })
}

export default async function LevelTestSitePage({ params }: Props) {
  const lang = await siteLang(params)
  const c = await getPageContent('test', lang)
  return <PublicLevelTest lang={lang} c={c} />
}
