import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { TipsQuery, parseQuery } from '@/lib/server/validation'
import { DEFAULT_INTERFACE_LANG } from '@/lib/languages'

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const parsed = parseQuery(request.nextUrl.searchParams, TipsQuery)
    if (parsed.error) return parsed.error
    const { language, level, interface_lang: interfaceLang } = parsed.data

    const load = (lang: string) => supabase
      .from('level_tips')
      .select('tip_text, sort_order')
      .eq('language', language)
      .eq('level', level)
      .eq('interface_language', lang)
      .order('sort_order')

    let { data: tips, error: tipsError } = await load(interfaceLang)
    // No tips written in this interface language yet: show the default (English) ones
    if (!tipsError && !tips?.length && interfaceLang !== DEFAULT_INTERFACE_LANG) {
      ;({ data: tips, error: tipsError } = await load(DEFAULT_INTERFACE_LANG))
    }

    if (tipsError) console.error('[tips] query error:', tipsError.message)

    if (!tips || tips.length === 0) {
      return NextResponse.json({ tip: null })
    }

    const now = new Date()
    const start = new Date(now.getFullYear(), 0, 0)
    const dayOfYear = Math.floor((now.getTime() - start.getTime()) / 86400000)
    const tip = tips[dayOfYear % tips.length]

    return NextResponse.json({ tip: tip.tip_text })
  } catch (err) {
    console.error('Tips route error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
