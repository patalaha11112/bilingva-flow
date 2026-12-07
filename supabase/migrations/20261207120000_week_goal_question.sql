-- "What shall we work on this week?": asked once a week, on the learner's
-- first visit to the home page (Monday or later). Holds the Monday (local date)
-- of the week it was last asked, so it is not asked twice in one week.
alter table public.user_profiles
  add column if not exists week_goal_asked date;

grant update (week_goal_asked) on public.user_profiles to authenticated;
