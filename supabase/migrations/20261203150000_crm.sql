-- Owner's panel (CRM): where learners came from, support conversations, and
-- admins' notes about a learner. Everything is written by the server (service
-- role); learners can only read their own support messages.

begin;

-- First visit before sign-up: { utm_source, utm_medium, utm_campaign, referrer, landing, at }
alter table public.user_profiles
  add column if not exists signup_source jsonb;

-- One conversation per learner
create table if not exists public.support_threads (
  user_id         uuid primary key references public.user_profiles(id) on delete cascade,
  status          text not null default 'open' check (status in ('open', 'closed')),
  tag             text check (tag in ('bug', 'idea', 'payment', 'question', 'other')),
  last_message_at timestamptz not null default now(),
  -- Unread on each side
  unread_admin    boolean not null default false,
  unread_user     boolean not null default false,
  created_at      timestamptz not null default now()
);

create table if not exists public.support_messages (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.support_threads(user_id) on delete cascade,
  author     text not null check (author in ('user', 'admin')),
  -- Which admin answered
  admin_id   uuid references public.user_profiles(id) on delete set null,
  body       text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists idx_support_messages_thread on public.support_messages (user_id, created_at);

-- Admins' notes about a learner, never shown to the learner
create table if not exists public.admin_notes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.user_profiles(id) on delete cascade,
  author_id  uuid references public.user_profiles(id) on delete set null,
  body       text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists idx_admin_notes_user on public.admin_notes (user_id, created_at desc);

alter table public.support_threads  enable row level security;
alter table public.support_messages enable row level security;
alter table public.admin_notes      enable row level security;

drop policy if exists "support_threads: read own" on public.support_threads;
create policy "support_threads: read own" on public.support_threads
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "support_messages: read own" on public.support_messages;
create policy "support_messages: read own" on public.support_messages
  for select to authenticated using ((select auth.uid()) = user_id);
-- admin_notes: no policies, service role only

commit;
