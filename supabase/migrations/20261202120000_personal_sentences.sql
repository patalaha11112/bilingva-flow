-- Personal sentences: written for one learner (their life, their mistakes),
-- so they never go to the shared pool and only their owner can read them.
-- owner_id null = shared pool, as before.

alter table public.sentences
  add column if not exists owner_id uuid references public.user_profiles(id) on delete cascade;

create index if not exists idx_sentences_owner on public.sentences (owner_id, language, created_at desc)
  where owner_id is not null;

drop policy if exists "sentences: read" on public.sentences;
create policy "sentences: read" on public.sentences
  for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));

drop policy if exists "sentence_parts: read" on public.sentence_parts;
create policy "sentence_parts: read" on public.sentence_parts
  for select to authenticated
  using (exists (
    select 1 from public.sentences s
    where s.id = sentence_parts.sentence_id
      and (s.owner_id is null or s.owner_id = (select auth.uid()))
  ));
