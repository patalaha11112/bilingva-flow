-- Gender and birth year/month, set by the learner in settings (all optional).
-- Gender picks the right forms in stories ("estoy cansada") and in feedback
-- addressed to the learner; age helps choose fitting story and essay topics.
alter table public.user_profiles
  add column if not exists gender text check (gender in ('male', 'female')),
  add column if not exists birth_year smallint check (birth_year between 1900 and 2100),
  add column if not exists birth_month smallint check (birth_month between 1 and 12);

grant update (gender, birth_year, birth_month) on public.user_profiles to authenticated;
