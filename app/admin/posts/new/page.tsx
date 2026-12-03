'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useT } from '@/hooks/use-t'
import { Skeleton } from '@/components/ui/skeleton'
import { PostEditor } from '@/components/admin/post-editor'
import { isContentLang } from '@/lib/site/config'
import type { SitePost } from '@/types/site'
import type { VersionRow } from '@/lib/site/translations'

export default function NewPostPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
      <NewPost />
    </Suspense>
  )
}

/** A new article, or (?from=<original>&lang=es) a new translation of one */
function NewPost() {
  const params = useSearchParams()
  const { t } = useT()
  const from = params.get('from')
  const lang = params.get('lang')
  const translating = !!from && isContentLang(lang)
  const [data, setData] = useState<{ post: SitePost; versions: VersionRow[] } | null | 'error'>(null)

  useEffect(() => {
    if (!translating) return
    fetch(`/api/admin/site/posts/${from}`)
      .then(async (res) => setData(res.ok ? await res.json() : 'error'))
      .catch(() => setData('error'))
  }, [from, translating])

  if (!translating) return <PostEditor />
  if (data === null) return <Skeleton className="h-96 rounded-2xl" />
  if (data === 'error') return <p className="py-16 text-center text-sm text-muted-foreground">{t.admin.loadError}</p>
  // Always translate from the original, even if the link came from another translation
  const original = data.post.translation_of ? data.versions.find((v) => v.id === data.post.translation_of) : null
  if (original) return <RedirectToOriginal originalId={original.id} lang={lang} />
  return <PostEditor key={`${from}-${lang}`} translateFrom={data.post} translateTo={lang} versions={data.versions} />
}

function RedirectToOriginal({ originalId, lang }: { originalId: string; lang: string }) {
  useEffect(() => { location.replace(`/admin/posts/new?from=${originalId}&lang=${lang}`) }, [originalId, lang])
  return <Skeleton className="h-96 rounded-2xl" />
}
