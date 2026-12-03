import { cache } from 'react'
import { createAdminClient } from '@/lib/supabase/admin'
import { SHARE_ID_RE } from '@/lib/public-test'
import type { LearningLang, Level } from '@/types/database'

export type Certificate = {
  shareId: string
  name: string
  language: LearningLang
  level: Level
  sublevel: string
  issued: string
}

/** A certificate by its public id (only tests that were graded and certified) */
export const getCertificate = cache(async (shareId: string): Promise<Certificate | null> => {
  if (!SHARE_ID_RE.test(shareId)) return null
  const { data, error } = await createAdminClient()
    .from('public_level_tests')
    .select('share_id, name, language, level, sublevel, certified_at, graded_at')
    .eq('share_id', shareId)
    .eq('status', 'graded')
    .maybeSingle()
  if (error) console.error('[certificate] read error:', error.message)
  if (!data?.name || !data.level) return null
  return {
    shareId: data.share_id as string,
    name: data.name as string,
    language: data.language as LearningLang,
    level: data.level as Level,
    sublevel: (data.sublevel as string | null) ?? (data.level as string),
    issued: (data.certified_at ?? data.graded_at) as string,
  }
})
