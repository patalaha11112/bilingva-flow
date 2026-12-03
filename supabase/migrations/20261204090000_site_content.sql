-- The public website's texts, edited in the admin panel (Pages and Posts).
-- The layout lives in code; here only the words. Read and written by the
-- server only (service role), like the other admin tables.

begin;

-- One row per page and language: { "hero.title": "…", … }. A missing field
-- falls back to English, then to the text built into the code.
create table if not exists public.site_pages (
  page        text not null check (page in ('common', 'home', 'about', 'contact', 'blog')),
  lang        text not null check (lang in ('en', 'ru', 'es', 'de')),
  content     jsonb not null default '{}',
  updated_by  uuid references public.user_profiles(id) on delete set null,
  updated_at  timestamptz not null default now(),
  primary key (page, lang)
);

create table if not exists public.site_posts (
  id              uuid primary key default gen_random_uuid(),
  lang            text not null check (lang in ('en', 'ru', 'es', 'de')),
  slug            text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  title           text not null check (char_length(title) between 1 and 160),
  excerpt         text not null default '' check (char_length(excerpt) <= 400),
  body            text not null default '' check (char_length(body) <= 60000),
  seo_title       text not null default '' check (char_length(seo_title) <= 160),
  seo_description text not null default '' check (char_length(seo_description) <= 300),
  status          text not null default 'draft' check (status in ('draft', 'published')),
  published_at    timestamptz,
  -- The same article in another language points to its original
  translation_of  uuid references public.site_posts(id) on delete set null,
  created_by      uuid references public.user_profiles(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (lang, slug)
);
create index if not exists idx_site_posts_list on public.site_posts (lang, status, published_at desc);

alter table public.site_pages enable row level security;
alter table public.site_posts enable row level security;
-- No policies: the server reads and writes them

-- The first article
insert into public.site_posts (lang, slug, title, excerpt, body, seo_title, seo_description, status, published_at)
values (
  'en',
  'why-back-translation-works',
  'Why translating there and back works, and how Bilingva Flow does it',
  'Back-translation is one of the oldest tricks of language tutors. Here is why it works so well and how we turned it into a five-minute daily exercise.',
  $post$Most language apps are great at one thing: helping you **recognise** words. You see a word, you pick the right answer, you get a green tick. But when you need to say something yourself, the words are suddenly not there.

Back-translation fixes exactly that gap. It is an old exercise that language tutors and translators have used for a long time, and it is the heart of Bilingva Flow.

## What back-translation is

The idea is simple:

1. You take a sentence in the language you are learning.
2. You translate it into your own language, in your own words.
3. Later, **without looking at the original**, you translate your own words back.
4. You compare your version with the original and look at every difference.

That is the whole "round trip": there and back.

## Why it works

### You build sentences instead of recognising them

Choosing the right answer from four options is recognition. Rebuilding a full sentence from memory is production, and it is much harder. That effort is exactly what moves grammar and vocabulary from "I know it when I see it" to "I can use it".

### The pause makes your memory work

If you translate back right away, you simply remember the original. A day later you don't: you have to reconstruct it. Recalling something after a break is one of the most reliable ways to make it last, and the round trip has that break built in.

### Your mistakes become visible

When you compare your version with the original, you don't get a vague "wrong". You see the exact word, ending or word order where you went another way. Those small, concrete differences are what you actually need to learn.

### It shows what you really mean

Sometimes your first translation already drifts from the original meaning. The round trip catches that too, which trains you to read more precisely, not just to translate word by word.

## How Bilingva Flow does it

In the app the exercise is called **Round trip**, and it takes a few minutes a day.

- **Day one:** you pick sentences from your personal set, written for your level, and translate them into your language. Then you save them for tomorrow.
- **Day two:** the original is hidden. You only see your own translation, and you turn it back into the language you are learning.
- **The check:** your version is laid next to the original with the differences highlighted. An AI teacher explains each real error in plain words: what is different, why, and how a native speaker would say it.

A few rules keep the feedback honest and useful:

- **A different correct wording is not a mistake.** If your sentence is natural and keeps the meaning, you hear how the original says it, as an alternative.
- **One error, one explanation.** No walls of grammar terms. If a term is needed, it comes with a short explanation.
- **Kind words, honest score.** You always hear what you did well, but a lost meaning is never scored as a small slip.

## A small example

Say the original Spanish sentence was:

> Vivo en Valencia desde hace dos años.

Your translation the first day: *I have been living in Valencia for two years.*

The next day you write back: *Vivo en Valencia por dos años.*

The check shows one difference: Spanish uses **desde hace** + time for something that started in the past and is still going on. *Por dos años* sounds like a planned length of time ("I am living there for two years"), not how long it has been going on. One small pattern, learned through your own mistake, and you will remember it far better than a rule from a textbook.

## Try it

The round trip works best as a habit: a few sentences a day, every day. Bilingva Flow sets everything up for you: your sentences, your level, the reminders of what to translate back. You only bring five minutes and a bit of curiosity.$post$,
  'Why back-translation works: the round-trip method explained',
  'Back-translation turns recognition into real speaking skill. Learn why translating there and back works and how Bilingva Flow makes it a daily habit.',
  'published',
  now()
)
on conflict (lang, slug) do nothing;

commit;

notify pgrst, 'reload schema';
