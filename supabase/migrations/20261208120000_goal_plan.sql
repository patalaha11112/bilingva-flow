-- "My goal" as a preparation plan: the real situations on the way to it
-- (built by the AI from the goal text), gone through one a day by the
-- goal-day sentence sets. Written only by the server; the learner reads it
-- with their own row.
alter table public.user_profiles
  add column if not exists goal_plan jsonb;
