-- The site's open level test (no sign-up) and its shareable certificates,
-- plus the new site pages (Pricing, Level test). Server only (service role).

begin;

-- New site pages
alter table public.site_pages drop constraint if exists site_pages_page_check;
alter table public.site_pages add constraint site_pages_page_check
  check (page in ('common', 'home', 'pricing', 'test', 'about', 'contact', 'blog'));

-- One row per test taken on the site. `id` is the private key of the session
-- (only the visitor's browser has it); `share_id` is the public certificate link.
create table if not exists public.public_level_tests (
  id                 uuid primary key default gen_random_uuid(),
  ip_hash            text not null,
  language           text not null,
  interface_language text not null,
  -- AI checks used in step 2 (capped per test) and their verdicts: the
  -- grade uses these, never verdicts sent by the browser
  checks             int not null default 0,
  verdicts           jsonb not null default '{}',
  status             text not null default 'started' check (status in ('started', 'grading', 'graded')),
  level              text,
  sublevel           text,
  result             jsonb,
  -- Filled in to get the certificate
  name               text check (char_length(name) <= 60),
  email              text check (char_length(email) <= 254),
  consent            boolean not null default false,
  share_id           text unique,
  source             jsonb,
  created_at         timestamptz not null default now(),
  graded_at          timestamptz,
  certified_at       timestamptz
);
create index if not exists idx_public_tests_ip on public.public_level_tests (ip_hash, created_at desc);
create index if not exists idx_public_tests_day on public.public_level_tests (created_at desc);

alter table public.public_level_tests enable row level security;
-- No policies: the server reads and writes it

commit;

notify pgrst, 'reload schema';
