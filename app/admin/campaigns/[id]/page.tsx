'use client'

import { use, useEffect, useState } from 'react'
import { useT } from '@/hooks/use-t'
import { Skeleton } from '@/components/ui/skeleton'
import { CampaignEditor } from '@/components/admin/campaign-editor'
import type { Campaign } from '@/types/campaign'

export default function EditCampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { t } = useT()
  const [campaign, setCampaign] = useState<Campaign | null | 'error'>(null)

  useEffect(() => {
    fetch(`/api/admin/campaigns/${id}`)
      .then(async (res) => setCampaign(res.ok ? ((await res.json()) as { campaign: Campaign }).campaign : 'error'))
      .catch(() => setCampaign('error'))
  }, [id])

  if (campaign === null) return <Skeleton className="h-96 rounded-2xl" />
  if (campaign === 'error') return <p className="py-16 text-center text-sm text-muted-foreground">{t.admin.loadError}</p>
  return <CampaignEditor campaign={campaign} />
}
