// ============================================
// LANGUAGE REGISTRY — the single source of truth for supported languages.
// Codes are ISO 639-1 and mean the same language in both lists
// ('es' is Spanish as an interface language and as a learning language).
//
// Adding an interface language: add an entry to INTERFACE_LANGUAGES, then fix
// every TypeScript error this produces (each one is a missing translation).
// Adding a learning language: add an entry to LEARNING_LANGUAGES.
// In both cases the matching Postgres enum must be extended with a migration:
//   alter type interface_lang add value '<code>';
//   alter type learning_lang  add value '<code>';
// ============================================

export interface InterfaceLanguageInfo {
  /** Name of the language in the language itself, shown in the picker */
  nativeName: string
  flag: string
  /** BCP 47 locale for <html lang>, Intl formatting, etc. */
  locale: string
  /** How the language is named in AI prompts */
  promptName: string
  /** Where "you" shows gender: examples for the AI (masculine, feminine, and wording that shows none) */
  genderForms?: { male: string; female: string; avoid: string; instead: string }
}

export const INTERFACE_LANGUAGES = {
  ru: {
    nativeName: 'Русский', flag: '🇷🇺', locale: 'ru-RU', promptName: 'Russian',
    genderForms: { male: '"ты справился", "ты готов"', female: '"ты справилась", "ты готова"', avoid: '"ты справился/справилась", "ты сделал", "ты готов"', instead: '"у тебя получилось", "тебе удалось", "отличная работа", "ты молодец"' },
  },
  en: { nativeName: 'English', flag: '🇺🇸', locale: 'en-US', promptName: 'English' },
  es: {
    nativeName: 'Español', flag: '🇪🇸', locale: 'es-ES', promptName: 'Spanish',
    genderForms: { male: '"estás listo", "bienvenido"', female: '"estás lista", "bienvenida"', avoid: '"estás listo/lista", "estás cansado"', instead: '"¡buen trabajo!", "lo has hecho muy bien", "te ha salido genial"' },
  },
  de: { nativeName: 'Deutsch', flag: '🇩🇪', locale: 'de-DE', promptName: 'German' },
  uk: {
    nativeName: 'Українська', flag: '🇺🇦', locale: 'uk-UA', promptName: 'Ukrainian',
    genderForms: { male: '"ти впорався", "ти готовий"', female: '"ти впоралася", "ти готова"', avoid: '"ти впорався/впоралася", "ти зробив", "ти готовий"', instead: '"у тебе вийшло", "тобі вдалося", "чудова робота", "ти молодець"' },
  },
} as const satisfies Record<string, InterfaceLanguageInfo>

export type InterfaceLang = keyof typeof INTERFACE_LANGUAGES

/** Used when neither the profile nor the browser gives a supported language */
export const DEFAULT_INTERFACE_LANG: InterfaceLang = 'en'

export interface LearningLanguageInfo {
  flag: string
  /** Name of the language, shown to the user in their interface language */
  name: Record<InterfaceLang, string>
  /** Locale for speech synthesis; also defines the dialect taught */
  ttsLocale: string
  /** Whether core/alphabet-data.ts has an alphabet for this language */
  hasAlphabet: boolean
  /** One of several variants of a language (see LEARNING_FAMILIES): picked in a second step */
  variant?: {
    family: keyof typeof LEARNING_FAMILIES
    label: Record<InterfaceLang, string>
    hint: Record<InterfaceLang, string>
  }
  prompt: {
    /** How the language (and dialect) is named in AI prompts */
    name: string
    /** Language-specific instructions for explaining sentence parts */
    explanationRules: readonly string[]
    /** Example of stress marking in pronunciation */
    pronunciationExample: string
  }
}

/** Languages taught in several variants: the picker shows the family, then its variants */
export const LEARNING_FAMILIES = {
  pt: { flag: '🇵🇹', name: { ru: 'Португальский', en: 'Portuguese', es: 'Portugués', de: 'Portugiesisch', uk: 'Португальська' } },
} as const satisfies Record<string, { flag: string; name: Record<InterfaceLang, string> }>

export const LEARNING_LANGUAGES = {
  es: {
    flag: '🇪🇸',
    name: { ru: 'Испанский', en: 'Spanish', es: 'Español', de: 'Spanisch', uk: 'Іспанська' },
    ttsLocale: 'es-ES',
    hasAlphabet: true,
    prompt: {
      name: 'Spanish (Castilian, Spain)',
      explanationRules: [
        'Verbs: mention infinitive form + what conjugation this is',
        'Nouns: mention grammatical gender (el/la) + note if similar to a {ui} word',
        'Prepositions and connectors: explain the usage pattern, not just the meaning',
      ],
      pronunciationExample: '"nosotros hablamos" → "nosOtros abLAmos"',
    },
  },
  en: {
    flag: '🇺🇸',
    name: { ru: 'Английский', en: 'English', es: 'Inglés', de: 'Englisch', uk: 'Англійська' },
    ttsLocale: 'en-US',
    hasAlphabet: true,
    prompt: {
      name: 'English (American)',
      explanationRules: [
        'Verbs: mention base form + tense; flag phrasal verbs and irregular past forms',
        'Nouns: note irregular plurals or countable/uncountable use when relevant',
        'Prepositions and connectors: explain the usage pattern, not just the meaning',
      ],
      pronunciationExample: '"I am reading" → "ai em REEding"',
    },
  },
  de: {
    flag: '🇩🇪',
    name: { ru: 'Немецкий', en: 'German', es: 'Alemán', de: 'Deutsch', uk: 'Німецька' },
    ttsLocale: 'de-DE',
    hasAlphabet: false,
    prompt: {
      name: 'German (standard German, Germany)',
      explanationRules: [
        'Verbs: mention the infinitive + tense; flag separable verbs (an|rufen) and verb-second / verb-final word order',
        'Nouns: always give the article (der/die/das) and the plural; mention the case (Nominativ, Akkusativ, Dativ, Genitiv) when it changes the form',
        'Prepositions and connectors: say which case they take and how they change word order (weil, dass → verb at the end)',
      ],
      pronunciationExample: '"wir sprechen" → "vir SHPRE-khen"',
    },
  },
  pt: {
    flag: '🇧🇷',
    name: { ru: 'Португальский (Бразилия)', en: 'Portuguese (Brazil)', es: 'Portugués (Brasil)', de: 'Portugiesisch (Brasilien)', uk: 'Португальська (Бразилія)' },
    ttsLocale: 'pt-BR',
    hasAlphabet: false,
    variant: {
      family: 'pt',
      label: { ru: 'Бразильский', en: 'Brazilian', es: 'Brasileño', de: 'Brasilianisch', uk: 'Бразильський' },
      hint: {
        ru: 'Бразилия — на нём говорит большинство',
        en: 'Brazil — spoken by most Portuguese speakers',
        es: 'Brasil — el que habla la mayoría',
        de: 'Brasilien — die meisten sprechen es',
        uk: 'Бразилія — нею говорить більшість',
      },
    },
    prompt: {
      name: 'Portuguese (Brazilian)',
      explanationRules: [
        'Verbs: mention the infinitive + tense and person; flag irregular verbs and ser/estar, ficar, ter/haver',
        'Nouns: mention grammatical gender (o/a) and contractions with prepositions (no, da, pelo…)',
        'Pronunciation-related spelling: note nasal vowels (ão, ã, õe) and the reduced final -e/-o when relevant',
      ],
      pronunciationExample: '"nós falamos" → "nOs faLAmus"',
    },
  },
  'pt-PT': {
    flag: '🇵🇹',
    name: { ru: 'Португальский (Португалия)', en: 'Portuguese (Portugal)', es: 'Portugués (Portugal)', de: 'Portugiesisch (Portugal)', uk: 'Португальська (Португалія)' },
    ttsLocale: 'pt-PT',
    hasAlphabet: false,
    variant: {
      family: 'pt',
      label: { ru: 'Европейский', en: 'European', es: 'Europeo', de: 'Europäisch', uk: 'Європейський' },
      hint: {
        ru: 'Португалия, а также Ангола и Мозамбик',
        en: 'Portugal, also Angola and Mozambique',
        es: 'Portugal, y también Angola y Mozambique',
        de: 'Portugal, auch Angola und Mosambik',
        uk: 'Португалія, а також Ангола й Мозамбік',
      },
    },
    prompt: {
      name: 'Portuguese (European, Portugal) — use European spelling, vocabulary and grammar, never Brazilian',
      explanationRules: [
        'Verbs: mention the infinitive + tense and person; flag irregular verbs, ser/estar, and "estar a + infinitive" for ongoing actions',
        'Nouns: mention grammatical gender (o/a) and contractions with prepositions (no, da, pelo…); note tu/você usage where relevant',
        'Pronunciation-related spelling: note reduced unstressed vowels, final -s sounding like "sh" and nasal vowels (ão, ã, õe)',
      ],
      pronunciationExample: '"nós falamos" → "nOsh fəLAmush"',
    },
  },
} as const satisfies Record<string, LearningLanguageInfo>

export type LearningLang = keyof typeof LEARNING_LANGUAGES

export const DEFAULT_LEARNING_LANG: LearningLang = 'es'

export const INTERFACE_LANG_CODES = Object.keys(INTERFACE_LANGUAGES) as InterfaceLang[]
export const LEARNING_LANG_CODES = Object.keys(LEARNING_LANGUAGES) as LearningLang[]

/** One entry of the learning-language picker: a language, or a family of variants */
export interface LearningChoice {
  id: string
  flag: string
  name: Record<InterfaceLang, string>
  /** One code, or the family's variants in registry order */
  codes: LearningLang[]
}

export const LEARNING_CHOICES: LearningChoice[] = LEARNING_LANG_CODES.reduce<LearningChoice[]>((list, code) => {
  const info: LearningLanguageInfo = LEARNING_LANGUAGES[code]
  const family = info.variant?.family
  if (!family) return [...list, { id: code, flag: info.flag, name: info.name, codes: [code] }]
  const existing = list.find((c) => c.id === family)
  if (existing) existing.codes.push(code)
  else list.push({ id: family, ...LEARNING_FAMILIES[family], codes: [code] })
  return list
}, [])

/** Text stored per interface language, e.g. topics.name = { ru: '…', en: '…' } */
export type Localized = Partial<Record<InterfaceLang, string>>

/** Picks the text for `lang`, falling back to the default interface language, then to any value */
export function localized(value: Localized | null | undefined, lang: InterfaceLang): string {
  if (!value) return ''
  return value[lang] || value[DEFAULT_INTERFACE_LANG] || Object.values(value).find(Boolean) || ''
}

export function getInterfaceLanguage(code: InterfaceLang): InterfaceLanguageInfo {
  return INTERFACE_LANGUAGES[code]
}

export function getLearningLanguage(code: LearningLang): LearningLanguageInfo {
  return LEARNING_LANGUAGES[code]
}
