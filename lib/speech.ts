import { getLearningLanguage, type LearningLang } from '@/lib/languages'
import { reportClientError } from '@/lib/report-error'

interface SpeakOptions {
  rate?: number
  onStart?: () => void
  onEnd?: () => void
}

// ============================================
// Browser speech synthesis. Devices carry many voices of very different
// quality (Apple ships novelty and robotic ones first), so the best voice for
// the language is chosen by name; until the voice list has loaded, the
// language alone picks the system voice.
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

if (typeof window !== 'undefined' && window.speechSynthesis) {
  // Start loading voices early and forget choices if the list changes
  window.speechSynthesis.getVoices()
  window.speechSynthesis.addEventListener?.('voiceschanged', () => chosen.clear())
}

// Phones are strict about speech:
// - iPhone speaks only when speak() runs right inside the tap — no waiting
//   for the voice list first (it is often empty on the first tap; then the
//   language alone picks the system voice);
// - Chrome drops an utterance that is garbage-collected before it ends, and
//   on Android can stay "paused" after the page was in the background;
// - cancel() immediately followed by speak() swallows the new one on some
//   phones, so it is called only when something is actually playing.
let current: SpeechSynthesisUtterance | null = null
let watchdog: ReturnType<typeof setTimeout> | null = null

/** Speaks text with the best voice for the given learning language, if the browser supports it */
export function speak(text: string, language: LearningLang, { rate = 0.9, onStart, onEnd }: SpeakOptions = {}) {
  if (typeof window === 'undefined' || !window.speechSynthesis) {
    reportClientError('js', 'Speech synthesis is not supported', { ua: navigator.userAgent.slice(0, 160) })
    return
  }
  const synth = window.speechSynthesis
  const locale = getLearningLanguage(language).ttsLocale
  if (watchdog) clearTimeout(watchdog)
  if (synth.speaking || synth.pending) synth.cancel()
  synth.resume()

  const say = (withVoice: boolean) => {
    const utter = new SpeechSynthesisUtterance(text)
    current = utter
    utter.lang = locale
    utter.rate = rate
    const voice = withVoice ? bestVoice(locale) : null
    if (voice) utter.voice = voice
    let started = false
    utter.onstart = () => { started = true; onStart?.() }
    utter.onend = () => { if (current === utter) current = null; onEnd?.() }
    utter.onerror = (e) => {
      if (current === utter) current = null
      onEnd?.()
      if (e.error !== 'interrupted' && e.error !== 'canceled') {
        reportClientError('js', `Speech failed: ${e.error}`, details(locale, voice))
      }
    }
    synth.speak(utter)
    // Silence: the chosen voice may be unusable here (a network voice
    // offline, a voice not installed) — try once more with the language only
    watchdog = setTimeout(() => {
      watchdog = null
      if (started || current !== utter) return
      synth.cancel()
      if (voice) say(false)
      else reportClientError('js', 'Speech did not start', details(locale, null))
    }, 2500)
  }
  say(true)
}

function details(locale: string, voice: SpeechSynthesisVoice | null) {
  return {
    locale,
    voice: voice ? `${voice.name} (${voice.lang}${voice.localService ? '' : ', network'})` : null,
    voices: window.speechSynthesis.getVoices().length,
    ua: navigator.userAgent.slice(0, 160),
  }
}

export function stopSpeaking() {
  if (watchdog) { clearTimeout(watchdog); watchdog = null }
  current = null
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    window.speechSynthesis.cancel()
  }
}
