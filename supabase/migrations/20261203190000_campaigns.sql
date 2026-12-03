-- Promotions (campaigns): admins show learners an offer in the app — invite a
-- friend, a subscription, come back to practise — to everyone, to chosen
-- people or to a filtered audience, once or on a schedule. Every show, tap and
-- dismissal is logged for the stats. Server only (service role).

begin;

create table if not exists public.campaigns (
  id          uuid primary key default gen_random_uuid(),
  -- Internal name in the admin panel
  name        text not null check (char_length(name) between 1 and 120),
  heading     text not null check (char_length(heading) between 1 and 120),
  body        text not null default '' check (char_length(body) <= 600),
  cta_kind    text not null default 'link' check (cta_kind in ('link', 'invite', 'none')),
  cta_label   text not null default '' check (char_length(cta_label) <= 40),
  cta_url     text not null default '' check (char_length(cta_url) <= 500),
  -- { mode: all | users | filter, userIds, interfaceLangs, learningLangs, levels, activeWithinDays, ... }
  audience    jsonb not null default '{"mode":"all"}',
  frequency   text not null default 'once' check (frequency in ('once', 'daily', 'every_n')),
  every_days  int not null default 2 check (every_days between 1 and 60),
  max_shows   int not null default 3 check (max_shows between 1 and 100),
  priority    int not null default 0,
  starts_at   timestamptz not null default now(),
  ends_at     timestamptz,
  active      boolean not null default false,
  created_by  uuid references public.user_profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.campaign_events (
  id          uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  user_id     uuid not null references public.user_profiles(id) on delete cascade,
  kind        text not null check (kind in ('shown', 'clicked', 'dismissed')),
  created_at  timestamptz not null default now()
);
create index if not exists idx_campaign_events_user on public.campaign_events (user_id, created_at desc);
create index if not exists idx_campaign_events_campaign on public.campaign_events (campaign_id, kind);

alter table public.campaigns       enable row level security;
alter table public.campaign_events enable row level security;
-- No policies: read and written by the server only

commit;

notify pgrst, 'reload schema';
