-- Errors learners and visitors run into (browser, server, AI), for the admin
-- panel's Errors section. Only the error itself and where it happened are
-- kept, never what the person wrote. Server only (service role).

begin;

create table if not exists public.app_errors (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  -- client: the browser; server: a page or API crash; ai: every model failed
  source       text not null check (source in ('client', 'server', 'ai')),
  -- js, promise, render, api, network, request, ai_failed, ai_quota
  kind         text not null check (char_length(kind) <= 40),
  -- Same error, same fingerprint: grouped in the admin panel
  fingerprint  text not null check (char_length(fingerprint) <= 64),
  message      text not null check (char_length(message) <= 1000),
  stack        text check (char_length(stack) <= 4000),
  path         text check (char_length(path) <= 300),
  user_id      uuid references public.user_profiles(id) on delete set null,
  ip_hash      text,
  user_agent   text check (char_length(user_agent) <= 300),
  context      jsonb,
  -- Marked as fixed; a new occurrence comes in unresolved again
  resolved_at  timestamptz
);
create index if not exists idx_app_errors_group on public.app_errors (fingerprint, created_at desc);
create index if not exists idx_app_errors_time on public.app_errors (created_at desc);
create index if not exists idx_app_errors_ip on public.app_errors (ip_hash, created_at desc);

alter table public.app_errors enable row level security;
-- No policies: the server reads and writes it

commit;

notify pgrst, 'reload schema';
