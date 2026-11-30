import { getLearningLanguage, type LearningLang } from '@/lib/languages'

interface SpeakOptions {
  rate?: number
  onStart?: () => void
  onEnd?: () => void
}

// ============================================
// Browser speech synthesis. Devices carry many voices of very different
// quality (Apple ships novelty and robotic ones first), so the best voice for
// the language is chosen by name, and the voice list — which Chrome loads
// asynchronously — is awaited on the first use.
// ============================================

/** Robotic or novelty voices (macOS / iOS) — used only if nothing else exists */
const POOR = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|grandma|grandpa|rocko|shelley|flo|eddy|reed|sandy|compact|espeak)\b/i
/** Signs of a high-quality voice, best first */
const GOOD: [RegExp, number][] = [
  [/natural|neural|premium|siri/i, 40],
  [/enhanced|online|wavenet/i, 30],
  [/google/i, 25],
  [/microsoft/i, 10],
]

function score(voice: SpeechSynthesisVoice, locale: string) {
  const lang = voice.lang.replace('_', '-')
  let s = lang === locale ? 20 : lang.startsWith(locale.split('-')[0]) ? 5 : -1000
  for (const [re, points] of GOOD) if (re.test(voice.name)) { s += points; break }
  if (POOR.test(voice.name)) s -= 100
  if (!voice.localService) s += 3 // network voices are usually the better ones
  return s
}

const chosen = new Map<string, SpeechSynthesisVoice | null>()

function bestVoice(locale: string): SpeechSynthesisVoice | null {
  if (chosen.has(locale)) return chosen.get(locale)!
  const voices = window.speechSynthesis.getVoices()
  if (voices.length === 0) return null
  const best = voices
    .map((v) => ({ v, s: score(v, locale) }))
    .filter((x) => x.s > -1000)
    .sort((a, b) => b.s - a.s)[0]?.v ?? null
  chosen.set(locale, best)
  return best
}

/** Resolves once the voice list is available (Chrome fills it asynchronously) */
function voicesReady(): Promise<void> {
  if (window.speechSynthesis.getVoices().length > 0) return Promise.resolve()
  return new Promise((resolve) => {
    const done = () => { window.speechSynthesis.removeEventListener('voiceschanged', done); resolve() }
    window.speechSynthesis.addEventListener('voiceschanged', done)
    setTimeout(done, 500)
  })
}

if (typeof window !== 'undefined' && window.speechSynthesis) {
  // Start loading voices early and forget choices if the list changes
  window.speechSynthesis.getVoices()
  window.speechSynthesis.addEventListener?.('voiceschanged', () => chosen.clear())
}

/** Speaks text with the best voice for the given learning language, if the browser supports it */
export function speak(text: string, language: LearningLang, { rate = 0.9, onStart, onEnd }: SpeakOptions = {}) {
  if (typeof window === 'undefined' || !window.speechSynthesis) return
  window.speechSynthesis.cancel()

  const locale = getLearningLanguage(language).ttsLocale
  const say = () => {
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = locale
    utter.rate = rate
    const voice = bestVoice(locale)
    if (voice) utter.voice = voice
    utter.onstart = () => onStart?.()
    utter.onend = () => onEnd?.()
    utter.onerror = () => onEnd?.()
    window.speechSynthesis.speak(utter)
  }

  if (window.speechSynthesis.getVoices().length > 0) say()
  else voicesReady().then(say)
}

export function stopSpeaking() {
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    window.speechSynthesis.cancel()
  }
}
