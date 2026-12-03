'use client'

import { use, useEffect, useState } from 'react'
import { useT } from '@/hooks/use-t'
import { Skeleton } from '@/components/ui/skeleton'
import { PostEditor } from '@/components/admin/post-editor'
import type { SitePost } from '@/types/site'

export default function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { t } = useT()
  const [post, setPost] = useState<SitePost | null | 'error'>(null)

  useEffect(() => {
    fetch(`/api/admin/site/posts/${id}`)
      .then(async (res) => setPost(res.ok ? ((await res.json()) as { post: SitePost }).post : 'error'))
      .catch(() => setPost('error'))
  }, [id])

  if (post === null) return <Skeleton className="h-96 rounded-2xl" />
  if (post === 'error') return <p className="py-16 text-center text-sm text-muted-foreground">{t.admin.loadError}</p>
  return <PostEditor post={post} />
}
