'use client'

import { use, useEffect, useState } from 'react'
import { useT } from '@/hooks/use-t'
import { Skeleton } from '@/components/ui/skeleton'
import { PostEditor } from '@/components/admin/post-editor'
import type { SitePost } from '@/types/site'
import type { VersionRow } from '@/lib/site/translations'

export default function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { t } = useT()
  const [data, setData] = useState<{ post: SitePost; versions: VersionRow[] } | null | 'error'>(null)

  useEffect(() => {
    fetch(`/api/admin/site/posts/${id}`)
      .then(async (res) => setData(res.ok ? await res.json() : 'error'))
      .catch(() => setData('error'))
  }, [id])

  if (data === null) return <Skeleton className="h-96 rounded-2xl" />
  if (data === 'error') return <p className="py-16 text-center text-sm text-muted-foreground">{t.admin.loadError}</p>
  // key: a fresh editor for every version
  return <PostEditor key={data.post.id} post={data.post} versions={data.versions} />
}
