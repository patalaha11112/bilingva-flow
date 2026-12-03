'use client'

import { use } from 'react'
import { notFound } from 'next/navigation'
import { PageEditor } from '@/components/admin/page-editor'
import { isPageKey } from '@/lib/site/config'

export default function EditSitePage({ params }: { params: Promise<{ page: string }> }) {
  const { page } = use(params)
  if (!isPageKey(page)) notFound()
  return <PageEditor page={page} />
}
