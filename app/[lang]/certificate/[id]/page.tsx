import { notFound } from 'next/navigation'
import { Container, ButtonLink } from '@/components/site/ui'
import { ShareCertificate } from '@/components/site/share-certificate'
import { getCertificate } from '@/lib/server/certificate'
import { getPageContent } from '@/lib/server/site'
import { certificateArt } from '@/lib/site/certificate-art'
import { CERT_SIZE } from '@/lib/site/certificate-image'
import { siteLang } from '@/lib/site/params'
import { SITE_URL, sitePath } from '@/lib/site/config'
import { certificateNumber } from '@/lib/public-test'
import type { Metadata } from 'next'

type Props = { params: Promise<{ lang: string; id: string }> }

// A certificate never changes: built on its first visit, then kept
export const dynamicParams = true
export function generateStaticParams() {
  return []
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const lang = await siteLang(params)
  const cert = await getCertificate(id)
  if (!cert) return {}
  const c = await getPageContent('test', lang)
  const art = certificateArt(cert, lang, c)
  const title = `${cert.name}: ${art.languageName} ${art.sublevel} · Become Bilingva`
  const description = c['certPage.shareText'].replace('{language}', art.languageName).replace('{level}', art.sublevel)
  const image = { url: sitePath(lang, 'certificate', cert.shareId, 'image'), ...CERT_SIZE, alt: title }
  return {
    title: { absolute: title },
    description,
    // A person's name: shared by them, but not for search engines
    robots: { index: false, follow: true },
    openGraph: { type: 'website', title, description, url: sitePath(lang, 'certificate', cert.shareId), images: [image], siteName: 'Become Bilingva' },
    twitter: { card: 'summary_large_image', title, description, images: [image.url] },
  }
}

export default async function CertificatePage({ params }: Props) {
  const { id } = await params
  const lang = await siteLang(params)
  const cert = await getCertificate(id)
  if (!cert) notFound()
  const c = await getPageContent('test', lang)
  const art = certificateArt(cert, lang, c)
  const pageUrl = SITE_URL + sitePath(lang, 'certificate', cert.shareId)
  const imageUrl = sitePath(lang, 'certificate', cert.shareId, 'image')
  const issued = new Date(cert.issued)

  return (
    <Container className="max-w-4xl space-y-10 py-12 sm:py-16">
      <h1 className="sr-only">{`${c['certPage.title']}: ${cert.name}, ${art.languageName} ${art.sublevel}`}</h1>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imageUrl}
        width={CERT_SIZE.width}
        height={CERT_SIZE.height}
        alt={`${c['certPage.title']}: ${cert.name}, ${art.languageName} ${art.sublevel} (${art.levelName})`}
        className="h-auto w-full rounded-3xl shadow-2xl shadow-primary/10"
      />

      <ShareCertificate
        c={c}
        pageUrl={pageUrl}
        downloadUrl={`${imageUrl}?download=1`}
        shareText={c['certPage.shareText'].replace('{language}', art.languageName).replace('{level}', art.sublevel)}
        linkedIn={{
          name: `${art.languageName} ${art.sublevel} (${art.levelName})`,
          issueYear: issued.getUTCFullYear(),
          issueMonth: issued.getUTCMonth() + 1,
          certId: certificateNumber(cert.shareId),
        }}
      />

      <div className="text-center">
        <ButtonLink href={sitePath(lang, 'level-test')} variant="outline" size="lg">{c['certPage.cta']}</ButtonLink>
      </div>
    </Container>
  )
}
