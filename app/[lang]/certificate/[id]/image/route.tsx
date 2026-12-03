import { NextRequest, NextResponse } from 'next/server'
import { getCertificate } from '@/lib/server/certificate'
import { getPageContent } from '@/lib/server/site'
import { certificateArt } from '@/lib/site/certificate-art'
import { certificateImage } from '@/lib/site/certificate-image'
import { isSiteLang } from '@/lib/site/config'
import { certificateNumber } from '@/lib/public-test'

type Ctx = { params: Promise<{ lang: string; id: string }> }

/** The certificate picture; ?download=1 saves it as a file */
export async function GET(request: NextRequest, { params }: Ctx) {
  const { lang, id } = await params
  if (!isSiteLang(lang)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const cert = await getCertificate(id)
  if (!cert) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const c = await getPageContent('test', lang)
  const download = request.nextUrl.searchParams.get('download') === '1'
  return certificateImage(certificateArt(cert, lang, c), {
    'Cache-Control': 'public, max-age=3600, s-maxage=86400',
    ...(download ? { 'Content-Disposition': `attachment; filename="bilingva-certificate-${certificateNumber(cert.shareId)}.png"` } : {}),
  })
}
