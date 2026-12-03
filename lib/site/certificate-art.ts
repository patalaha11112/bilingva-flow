import { getMessages } from '@/locales'
import { getLearningLanguage } from '@/lib/languages'
import { certificateNumber } from '@/lib/public-test'
import { SITE_URL, sitePath, type ContentLang } from '@/lib/site/config'
import type { Certificate } from '@/lib/server/certificate'
import type { CertificateArt } from '@/lib/site/certificate-image'
import type { PageContent } from '@/lib/site/pages'
import type { InterfaceLang } from '@/types/database'

/** Everything the certificate shows, in the site's language */
export function certificateArt(cert: Certificate, lang: ContentLang, c: PageContent): CertificateArt {
  const t = getMessages(lang as InterfaceLang)
  return {
    title: c['certPage.title'],
    awarded: c['certPage.awarded'],
    name: cert.name,
    reached: c['certPage.reached'],
    sublevel: cert.sublevel.replace('-', '−'),
    levelName: t.levels[cert.level],
    inLabel: c['certPage.in'],
    languageName: getLearningLanguage(cert.language).name[lang as InterfaceLang],
    issuedLabel: c['certPage.issued'],
    issued: new Date(cert.issued).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
    idLabel: c['certPage.id'],
    number: certificateNumber(cert.shareId),
    disclaimer: c['certPage.disclaimer'],
    url: (SITE_URL + sitePath(lang, 'certificate', cert.shareId)).replace(/^https?:\/\//, ''),
  }
}
