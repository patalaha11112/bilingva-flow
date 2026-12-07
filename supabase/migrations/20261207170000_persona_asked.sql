-- Gender and birth year/month are asked once: in the level test (next to the
-- essay) or, for those who skipped it, in a one-time window on the home page.
-- Set when that question has been shown and answered or skipped.
alter table public.user_profiles
  add column if not exists persona_asked_at timestamptz;

grant update (persona_asked_at) on public.user_profiles to authenticated;
