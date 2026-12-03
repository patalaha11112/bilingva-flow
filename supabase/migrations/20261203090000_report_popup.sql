-- "Your weekly summary is ready" popup: which kind of report was already
-- shown, so each one (interim, then full) pops up only once.

alter table public.weekly_reports
  add column if not exists popup_seen text check (popup_seen in ('interim', 'full'));
