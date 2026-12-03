import { ImageResponse } from 'next/og'

// ============================================
// The certificate as a 1200×630 picture: shown on its page, downloaded, and
// used as the link preview on social networks.
// ============================================

export const CERT_SIZE = { width: 1200, height: 630 }

/** Noto Sans (Latin, Cyrillic, Greek…), fetched once and kept in the data cache. Nothing personal is sent */
async function font(weight: 400 | 700): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Noto+Sans:wght@${weight}`, { cache: 'force-cache' })).text()
    const url = /src: url\((.+?)\) format\('truetype'\)/.exec(css)?.[1]
    if (!url) return null
    return await (await fetch(url, { cache: 'force-cache' })).arrayBuffer()
  } catch {
    return null
  }
}

export type CertificateArt = {
  title: string
  awarded: string
  name: string
  reached: string
  sublevel: string
  levelName: string
  inLabel: string
  languageName: string
  issuedLabel: string
  issued: string
  idLabel: string
  number: string
  disclaimer: string
  url: string
}

const AMBER = '#b06a1f'
const INK = '#2a211a'
const MUTED = '#7a6e62'
const PAPER = '#fbf8f3'

export async function certificateImage(a: CertificateArt, headers?: Record<string, string>) {
  const [regular, bold] = await Promise.all([font(400), font(700)])
  const fonts = [
    ...(regular ? [{ name: 'Noto Sans', data: regular, weight: 400 as const, style: 'normal' as const }] : []),
    ...(bold ? [{ name: 'Noto Sans', data: bold, weight: 700 as const, style: 'normal' as const }] : []),
  ]

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: '#efe6d8', padding: 28, fontFamily: 'Noto Sans' }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: PAPER, border: `3px solid ${AMBER}`, borderRadius: 28, padding: '40px 56px', position: 'relative' }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 48, height: 48, borderRadius: 14, background: AMBER, color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, fontWeight: 700 }}>B</div>
              <div style={{ fontSize: 26, fontWeight: 700, color: INK }}>Bilingva Flow</div>
            </div>
            <div style={{ fontSize: 20, color: MUTED, letterSpacing: 3, textTransform: 'uppercase' }}>{a.title}</div>
          </div>

          {/* Body */}
          <div style={{ display: 'flex', flex: 1, alignItems: 'center', gap: 48, marginTop: 8 }}>
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
              <div style={{ fontSize: 24, color: MUTED }}>{a.awarded}</div>
              <div style={{ fontSize: a.name.length > 26 ? 52 : 64, fontWeight: 700, color: INK, lineHeight: 1.1, marginTop: 6 }}>{a.name}</div>
              <div style={{ fontSize: 24, color: MUTED, marginTop: 18 }}>{`${a.reached} ${a.inLabel} ${a.languageName}`}</div>
              <div style={{ fontSize: 30, fontWeight: 700, color: AMBER, marginTop: 4 }}>{a.levelName}</div>
            </div>
            <div style={{ width: 250, height: 250, borderRadius: 125, border: `6px solid ${AMBER}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'white' }}>
              <div style={{ fontSize: 96, fontWeight: 700, color: AMBER, lineHeight: 1 }}>{a.sublevel}</div>
              <div style={{ fontSize: 20, color: MUTED, marginTop: 8, letterSpacing: 2 }}>CEFR</div>
            </div>
          </div>

          {/* Footer */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderTop: '2px solid #e8ddcc', paddingTop: 18 }}>
            <div style={{ display: 'flex', gap: 40, fontSize: 18, color: MUTED }}>
              <div style={{ display: 'flex', flexDirection: 'column' }}><span>{a.issuedLabel}</span><span style={{ color: INK, fontWeight: 700, fontSize: 20 }}>{a.issued}</span></div>
              <div style={{ display: 'flex', flexDirection: 'column' }}><span>{a.idLabel}</span><span style={{ color: INK, fontWeight: 700, fontSize: 20 }}>{a.number}</span></div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', maxWidth: 520, fontSize: 15, color: MUTED, textAlign: 'right' }}>
              <span>{a.disclaimer}</span>
              <span style={{ color: AMBER, fontSize: 17, marginTop: 4 }}>{a.url}</span>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...CERT_SIZE, fonts: fonts.length ? fonts : undefined, headers }
  )
}
