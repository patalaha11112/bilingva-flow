-- When the learner last opened the app (auth only knows the last sign-in,
-- and people stay signed in). Written by the server, at most every 5 minutes;
-- read on the admin stats page.

alter table public.user_profiles
  add column if not exists last_seen_at timestamptz;
