-- "My goal": what the learner wants to prepare for soon (an exam, a doctor's
-- visit, a driving test…). Written by the learner in settings or at the end of
-- the level test; sentence stories and essay topics are chosen around it.
alter table public.user_profiles
  add column if not exists learning_goal text check (char_length(learning_goal) <= 1000);

grant update (learning_goal) on public.user_profiles to authenticated;
