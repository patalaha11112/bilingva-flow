-- Support chat, live: screenshots in messages, messages arriving in real
-- time (Supabase Realtime), and admins able to receive every conversation.

begin;

-- Up to 3 image paths in the private "support" storage bucket
alter table public.support_messages
  add column if not exists attachments text[] not null default '{}';
-- A message may be only a screenshot
alter table public.support_messages drop constraint if exists support_messages_body_check;
alter table public.support_messages add constraint support_messages_body_check check (char_length(body) <= 4000);

-- Private bucket: images only, at most 5 MB (the app shrinks them first)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('support', 'support', false, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

-- Admins can read every conversation (Realtime delivers only rows the reader may select).
-- app_admins itself stays closed; this function only answers "am I an admin?".
create or replace function public.is_app_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.app_admins where user_id = auth.uid())
$$;
revoke all on function public.is_app_admin() from public;
grant execute on function public.is_app_admin() to authenticated;

drop policy if exists "support_threads: admins read" on public.support_threads;
create policy "support_threads: admins read" on public.support_threads
  for select to authenticated using (public.is_app_admin());

drop policy if exists "support_messages: admins read" on public.support_messages;
create policy "support_messages: admins read" on public.support_messages
  for select to authenticated using (public.is_app_admin());

-- Realtime
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'support_messages') then
    alter publication supabase_realtime add table public.support_messages;
  end if;
end $$;

commit;

notify pgrst, 'reload schema';
