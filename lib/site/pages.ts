import type { ContentLang, PageKey } from '@/lib/site/config'

// ============================================
// The texts of every site page: which fields there are (the layout is fixed
// in code) and the English text each field starts with. The admin panel saves
// only the texts; a field left empty falls back to English.
// Long texts: an empty line starts a new paragraph.
// ============================================

/** What a field is: decides its label in the admin panel */
export type FieldKind =
  | 'eyebrow' | 'title' | 'subtitle' | 'text' | 'button' | 'link' | 'note'
  | 'question' | 'answer' | 'seoTitle' | 'seoDescription' | 'email' | 'mock' | 'price' | 'list' | 'label'

export type SiteField = {
  key: string
  kind: FieldKind
  /** The English text the page starts with */
  value: string
  /** Shown as a big text box */
  long?: boolean
  /** Numbered items: "Step 2", "Question 3" */
  n?: number
}

export type SectionId =
  | 'header' | 'footer' | 'cta' | 'seo' | 'hero' | 'mock' | 'steps' | 'method' | 'features'
  | 'faq' | 'blogTeaser' | 'story' | 'developer' | 'app' | 'values' | 'chat' | 'email' | 'list' | 'postCta'
  | 'plans' | 'free' | 'standard' | 'pro' | 'refugee' | 'setup' | 'cert' | 'limit' | 'next' | 'certPage'

export type SiteSection = { id: SectionId; fields: SiteField[] }

const f = (key: string, kind: FieldKind, value: string, extra: Partial<SiteField> = {}): SiteField => ({ key, kind, value, ...extra })

/** n items, each with a title and a text */
const items = (prefix: string, list: [string, string][]): SiteField[] =>
  list.flatMap(([title, text], i) => [
    f(`${prefix}.${i + 1}.title`, 'title', title, { n: i + 1 }),
    f(`${prefix}.${i + 1}.text`, 'text', text, { n: i + 1, long: true }),
  ])

const seo = (title: string, description: string): SiteSection => ({
  id: 'seo',
  fields: [f('seo.title', 'seoTitle', title), f('seo.description', 'seoDescription', description, { long: true })],
})

export const SITE_PAGES: Record<PageKey, SiteSection[]> = {
  // Shared by every page: the header, the footer, the closing call to action
  common: [
    {
      id: 'header',
      fields: [
        f('nav.method', 'link', 'How it works'),
        f('nav.pricing', 'link', 'Pricing'),
        f('nav.test', 'link', 'Level test'),
        f('nav.blog', 'link', 'Blog'),
        f('nav.about', 'link', 'About'),
        f('nav.contact', 'link', 'Contact'),
        f('header.login', 'button', 'Log in'),
        f('header.cta', 'button', 'Try it free'),
        f('nav.menu', 'note', 'Open menu'),
        f('nav.close', 'note', 'Close menu'),
        f('nav.skip', 'note', 'Skip to content'),
      ],
    },
    {
      id: 'cta',
      fields: [
        f('cta.title', 'title', 'Start your first set today'),
        f('cta.text', 'text', 'It takes a minute to sign up and about 15 minutes a day to practise. Free during early access.', { long: true }),
        f('cta.button', 'button', 'Try it free'),
      ],
    },
    {
      id: 'footer',
      fields: [
        f('footer.tagline', 'text', 'Learn a language 15 minutes a day, with sentences written for you.', { long: true }),
        f('footer.product', 'label', 'Product'),
        f('footer.company', 'label', 'Company'),
        f('footer.account', 'label', 'Account'),
        f('footer.rights', 'note', 'All rights reserved.'),
        f('footer.theme', 'label', 'Theme'),
        f('footer.light', 'label', 'Light'),
        f('footer.dark', 'label', 'Dark'),
      ],
    },
  ],

  home: [
    seo(
      'Become Bilingva: learn a language with sentences written for you',
      'Understand real sentences, translate them there and back, write a short essay and get honest AI feedback. 15 minutes a day. Spanish, English, German, Portuguese.'
    ),
    {
      id: 'hero',
      fields: [
        f('hero.eyebrow', 'eyebrow', 'Spanish · English · German · Portuguese'),
        f('hero.title', 'title', 'Learn a language with sentences written just for you'),
        f('hero.subtitle', 'subtitle', 'Fifteen minutes a day: understand real sentences, translate them there and back, write a few lines of your own and get honest, friendly feedback from AI.', { long: true }),
        f('hero.button', 'button', 'Try it free'),
        f('hero.secondary', 'button', 'See how it works'),
        f('hero.note', 'note', 'Free during early access. Nothing to install.'),
      ],
    },
    {
      id: 'mock',
      fields: [
        f('mock.label', 'mock', 'Bidirectional translation · translate back'),
        f('mock.yoursLabel', 'mock', 'Your translation, yesterday'),
        f('mock.yours', 'mock', 'I have been living in Valencia for two years.'),
        f('mock.attemptLabel', 'mock', 'Your version today'),
        f('mock.attempt', 'mock', 'Vivo en Valencia desde hace dos años.'),
        f('mock.verdict', 'mock', 'Almost exact. Great!'),
        f('mock.tip', 'mock', '"desde hace" + time: how long something has been going on.'),
      ],
    },
    {
      id: 'steps',
      fields: [
        f('steps.title', 'title', 'Your day in three steps'),
        f('steps.subtitle', 'subtitle', 'Short, focused tasks that build on each other. Do them in one sitting or across the day.', { long: true }),
        ...items('steps', [
          ['Read and understand', 'A fresh set of sentences on one topic, written for your level. Mark the parts you understand without a translation; the rest stays with you for practice.'],
          ['Translate there and back', 'Translate a sentence into your own language. The next day the original is hidden: turn your words back and see exactly where your version differs.'],
          ['Write a short essay', 'Use the words of the day in a few sentences of your own. The AI checks it, explains every fix in plain words and gives an honest score.'],
        ]),
      ],
    },
    {
      id: 'method',
      fields: [
        f('method.eyebrow', 'eyebrow', 'The method'),
        f('method.title', 'title', 'Why bidirectional translation works'),
        f('method.text', 'text', 'Back-translation is an old tutor’s exercise: translate a text into your language, then rebuild the original from your own translation. We made it a daily habit and added a patient AI teacher.', { long: true }),
        ...items('method', [
          ['You build, not just recognise', 'Recognising a word is easy. Rebuilding a whole sentence from memory is what makes grammar and vocabulary stick.'],
          ['A day later, on purpose', 'Translating back after a night’s sleep makes your memory work to recall the sentence, and that effort is what you keep.'],
          ['Mistakes you can see', 'Your version is laid next to the original, so you see the exact words where you went another way.'],
          ['Explained in plain words', 'No grammar jargon: what was different, why, and how a native speaker would say it.'],
        ]),
        f('method.link', 'link', 'Read more about the method'),
      ],
    },
    {
      id: 'features',
      fields: [
        f('features.title', 'title', 'Built around you'),
        ...items('features', [
          ['Personal sentences', 'Every set is written for you: your level, your topics and the mistakes you make most often.'],
          ['Honest AI review', 'A clear score and the reasons behind it. Kind words, but never an inflated grade.'],
          ['Level test in 10 minutes', 'An adaptive test finds where you are, from A1 to C2, and sets everything up for you.'],
          ['Weekly report', 'A midweek check-in and a full report on Sunday: what improved and what to focus on next.'],
          ['Sets that roll on', 'Sentences you have mastered leave the set; the ones still hard for you stay until they click.'],
          ['In your language', 'The app speaks English, Spanish, German and Russian, with translations into your language.'],
        ]),
      ],
    },
    {
      id: 'faq',
      fields: [
        f('faq.title', 'title', 'Questions'),
        ...([
          ['Which languages can I learn?', 'Spanish, English, German and Portuguese (Brazil and Portugal).'],
          ['Is it free?', 'Yes, everything is free during early access. We will let you know well in advance before anything changes.'],
          ['How much time do I need?', 'About 15 minutes a day is enough for the three daily tasks.'],
          ['What level do I need?', 'Any, from complete beginner to advanced. The level test helps you start in the right place.'],
          ['Does it work on my phone?', 'Yes. It works in the browser on any phone or computer, nothing to install.'],
        ] as [string, string][]).flatMap(([q, a], i) => [
          f(`faq.${i + 1}.q`, 'question', q, { n: i + 1 }),
          f(`faq.${i + 1}.a`, 'answer', a, { n: i + 1, long: true }),
        ]),
      ],
    },
    {
      id: 'blogTeaser',
      fields: [f('blogTeaser.title', 'title', 'From the blog'), f('blogTeaser.button', 'link', 'All articles')],
    },
  ],

  pricing: [
    seo('Pricing: Become Bilingva', 'Start free. Standard for 5 euros a month, Pro for 10 euros a month. Discounts of up to 70% for refugees.'),
    {
      id: 'hero',
      fields: [
        f('hero.eyebrow', 'eyebrow', 'Pricing'),
        f('hero.title', 'title', 'Simple plans, fair prices'),
        f('hero.subtitle', 'subtitle', 'Start free and build the habit. Upgrade when you want more practice.', { long: true }),
      ],
    },
    {
      id: 'plans',
      fields: [
        f('plans.period', 'label', '/ month'),
        f('plans.popular', 'label', 'Most popular'),
        f('plans.note', 'note', 'During early access every feature is free. Paid plans start later, and we will tell you well in advance.', { long: true }),
      ],
    },
    {
      id: 'free',
      fields: [
        f('free.name', 'title', 'Free'),
        f('free.price', 'price', '€0'),
        f('free.text', 'text', 'Try the method and build a daily habit.', { long: true }),
        f('free.features', 'list', 'Daily set of sentences for your level\nBidirectional translation practice\nShort essay with AI review\nLevel test', { long: true }),
        f('free.button', 'button', 'Start free'),
      ],
    },
    {
      id: 'standard',
      fields: [
        f('standard.name', 'title', 'Standard'),
        f('standard.price', 'price', '€5'),
        f('standard.text', 'text', 'For a steady daily routine.', { long: true }),
        f('standard.features', 'list', 'Everything in Free\nMore sentences and bidirectional translations every day\nDetailed essay reviews\nWeekly progress report', { long: true }),
        f('standard.button', 'button', 'Choose Standard'),
      ],
    },
    {
      id: 'pro',
      fields: [
        f('pro.name', 'title', 'Pro'),
        f('pro.price', 'price', '€10'),
        f('pro.text', 'text', 'For faster progress and the most practice.', { long: true }),
        f('pro.features', 'list', 'Everything in Standard\nExtra essays on personal topics\nHighest daily limits\nPriority support', { long: true }),
        f('pro.button', 'button', 'Choose Pro'),
      ],
    },
    {
      id: 'refugee',
      fields: [
        f('refugee.title', 'title', 'Are you a refugee?'),
        f('refugee.text', 'text', 'Learning the language of a new country matters most when life has been turned upside down. Contact us and we can give you a discount of up to 70%.', { long: true }),
        f('refugee.button', 'button', 'Contact us'),
      ],
    },
  ],

  test: [
    seo('Free language level test: find your CEFR level in 10 minutes', 'Free adaptive test for Spanish, English, German and Portuguese. Get your CEFR level from A1 to C2 and a certificate to share.'),
    {
      id: 'hero',
      fields: [
        f('hero.eyebrow', 'eyebrow', 'Free level test'),
        f('hero.title', 'title', 'What is your real level?'),
        f('hero.subtitle', 'subtitle', 'An adaptive test of about 10 minutes: understand, translate, write. Get your CEFR level from A1 to C2 and a certificate to share.', { long: true }),
      ],
    },
    {
      id: 'setup',
      fields: [
        f('setup.learn', 'label', 'Language to test'),
        f('setup.native', 'label', 'Your language'),
        f('setup.nativeHint', 'note', 'Translations and feedback will be in this language.'),
        f('setup.start', 'button', 'Start the test'),
        f('setup.note', 'note', 'No sign-up needed. It is not an exam: not understanding something is fine.', { long: true }),
      ],
    },
    {
      id: 'cert',
      fields: [
        f('cert.title', 'title', 'Get your certificate'),
        f('cert.text', 'text', 'Add your name for the certificate and your email to keep your result.', { long: true }),
        f('cert.name', 'label', 'Your name on the certificate'),
        f('cert.email', 'label', 'Email'),
        f('cert.consent', 'note', 'Send me my result and occasional learning tips. I can unsubscribe at any time.', { long: true }),
        f('cert.button', 'button', 'Get my certificate'),
        f('cert.privacy', 'note', 'We never share your email.'),
        f('cert.error', 'note', 'Something went wrong. Please try again.'),
      ],
    },
    {
      id: 'next',
      fields: [
        f('next.title', 'title', 'Practise at your level'),
        f('next.text', 'text', 'Become Bilingva writes sentences for exactly this level and checks your writing every day.', { long: true }),
        f('next.button', 'button', 'Start learning free'),
      ],
    },
    {
      id: 'limit',
      fields: [
        f('limit.title', 'title', 'The free test is busy right now'),
        f('limit.text', 'text', 'Too many tests have been taken here today. Sign up for free: in the app the level test is always available.', { long: true }),
        f('limit.button', 'button', 'Sign up free'),
      ],
    },
    {
      id: 'certPage',
      fields: [
        f('certPage.title', 'title', 'Language level certificate'),
        f('certPage.awarded', 'label', 'This certifies that'),
        f('certPage.reached', 'label', 'reached the level'),
        f('certPage.in', 'label', 'in'),
        f('certPage.issued', 'label', 'Issued'),
        f('certPage.id', 'label', 'Certificate ID'),
        f('certPage.disclaimer', 'note', 'An estimate by the Become Bilingva adaptive test, not an official CEFR exam.', { long: true }),
        f('certPage.share', 'title', 'Share your result'),
        f('certPage.shareText', 'text', 'I just tested my {language} with Become Bilingva: level {level}! What is yours?', { long: true }),
        f('certPage.download', 'button', 'Download image'),
        f('certPage.copy', 'button', 'Copy link'),
        f('certPage.copied', 'note', 'Link copied'),
        f('certPage.linkedin', 'button', 'Add to LinkedIn'),
        f('certPage.cta', 'button', 'Take the test yourself'),
      ],
    },
  ],

  about: [
    seo('About Become Bilingva', 'Why Become Bilingva exists, who builds it and how the app helps you learn a language a little every day.'),
    {
      id: 'hero',
      fields: [
        f('hero.eyebrow', 'eyebrow', 'About us'),
        f('hero.title', 'title', 'A language app made by a learner, for learners'),
        f('hero.subtitle', 'subtitle', 'Become Bilingva turns a classic tutor’s exercise into fifteen calm, focused minutes a day.', { long: true }),
      ],
    },
    {
      id: 'story',
      fields: [
        f('story.title', 'title', 'How it started'),
        f('story.text', 'text', 'Become Bilingva started as a personal tool. Language apps were fun, but after months of streaks it was still hard to put together a real sentence.\n\nThe old tutor’s exercise worked much better: translate a text into your own language, then rebuild the original a day later. So we turned it into a daily routine and added AI that writes sentences for your level and explains every difference in plain words.', { long: true }),
      ],
    },
    {
      id: 'developer',
      fields: [
        f('developer.title', 'title', 'Who builds it'),
        f('developer.text', 'text', 'Become Bilingva is built and run by an independent developer, not a big company. Every message in the support chat is read by the person who works on the app, and many features started as a learner’s suggestion.', { long: true }),
      ],
    },
    {
      id: 'app',
      fields: [
        f('app.title', 'title', 'The app'),
        f('app.text', 'text', 'Three short tasks a day: understand, translate there and back, write. Everything adapts to you: the sentences, the topics, the words to practise and the weekly report. It runs in the browser on your phone or computer.', { long: true }),
      ],
    },
    {
      id: 'values',
      fields: [
        f('values.title', 'title', 'What we care about'),
        ...items('values', [
          ['Honesty', 'Real scores and clear explanations, never fake progress.'],
          ['Your time', 'Fifteen focused minutes beat an hour of tapping.'],
          ['Real language', 'Natural sentences people actually say, not textbook phrases.'],
        ]),
      ],
    },
  ],

  contact: [
    seo('Contact Become Bilingva', 'Questions, ideas or partnerships: how to reach the Become Bilingva team.'),
    {
      id: 'hero',
      fields: [
        f('hero.title', 'title', 'Get in touch'),
        f('hero.subtitle', 'subtitle', 'Questions, ideas, partnerships or a bug you found: we would love to hear from you.', { long: true }),
      ],
    },
    {
      id: 'chat',
      fields: [
        f('chat.title', 'title', 'Already learning with us?'),
        f('chat.text', 'text', 'The fastest way is the support chat in the app: Settings → Write to us. We usually reply within a day.', { long: true }),
        f('chat.button', 'button', 'Open the support chat'),
      ],
    },
    {
      id: 'email',
      fields: [
        f('email.title', 'title', 'Email'),
        f('email.text', 'text', 'For partnerships, press and everything else.', { long: true }),
        f('email.address', 'email', ''),
      ],
    },
  ],

  blog: [
    seo('Blog: Become Bilingva', 'Methods, tips and stories about learning a language a little every day.'),
    {
      id: 'hero',
      fields: [
        f('hero.title', 'title', 'Blog'),
        f('hero.subtitle', 'subtitle', 'Methods, tips and stories about learning a language a little every day.', { long: true }),
      ],
    },
    {
      id: 'list',
      fields: [
        f('list.empty', 'text', 'No articles yet. Come back soon.'),
        f('list.read', 'link', 'Read the article'),
        f('list.minutes', 'note', '{n} min read'),
        f('list.back', 'link', 'All articles'),
      ],
    },
    {
      id: 'postCta',
      fields: [
        f('postCta.title', 'title', 'Try bidirectional translation yourself'),
        f('postCta.text', 'text', 'Your first set of sentences is ready in about a minute.', { long: true }),
        f('postCta.button', 'button', 'Try it free'),
      ],
    },
  ],
}

export type PageContent = Record<string, string>

/** Every field key of a page */
export function pageKeys(page: PageKey): string[] {
  return SITE_PAGES[page].flatMap((s) => s.fields.map((x) => x.key))
}

/** The English starting texts of a page */
export function pageDefaults(page: PageKey): PageContent {
  return Object.fromEntries(SITE_PAGES[page].flatMap((s) => s.fields.map((x) => [x.key, x.value])))
}

/**
 * What the page shows: the saved texts in its language, then the saved
 * English ones, then the starting texts, field by field. Unknown keys are dropped.
 */
export function mergeContent(page: PageKey, saved: Partial<Record<ContentLang, PageContent>>, lang: ContentLang): PageContent {
  const defaults = pageDefaults(page)
  const out: PageContent = {}
  for (const key of Object.keys(defaults)) {
    const own = saved[lang]?.[key]?.trim()
    const en = saved.en?.[key]?.trim()
    out[key] = own || en || defaults[key]
  }
  return out
}
