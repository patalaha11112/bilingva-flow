import { notFound } from 'next/navigation'
import { isSiteLang, type ContentLang } from '@/lib/site/config'

/** The page's language from its address, or a 404 */
export async function siteLang(params: Promise<{ lang: string }>): Promise<ContentLang> {
  const { lang } = await params
  if (!isSiteLang(lang)) notFound()
  return lang
}
