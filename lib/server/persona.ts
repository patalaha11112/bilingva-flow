import type { SupabaseClient } from '@supabase/supabase-js'
import type { Gender } from '@/types/database'

// ============================================
// Gender and age the learner gave in settings (both optional): the forms of
// "I" in stories and of "you" in feedback, and situations fitting their age.
// ============================================

/** Gender and age as set in settings (null when not said, or before migration 20261207150000) */
export function personaOf(profile: { gender?: string | null; birth_year?: number | null; birth_month?: number | null } | null, now = new Date()) {
  const gender: Gender | null = profile?.gender === 'male' || profile?.gender === 'female' ? profile.gender : null
  const year = profile?.birth_year
  let age: number | null = null
  if (year) {
    age = now.getFullYear() - year
    if (profile?.birth_month && now.getMonth() + 1 < profile.birth_month) age -= 1
    if (age < 5 || age > 110) age = null
  }
  return { gender, age }
}

/** The learner's gender (for feedback addressed to them) */
export async function getGender(supabase: SupabaseClient, userId: string): Promise<Gender | null> {
  // '*': still works before the gender column exists
  const { data } = await supabase.from('user_profiles').select('*').eq('id', userId).maybeSingle()
  return personaOf(data).gender
}
