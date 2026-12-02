-- Interim weekly report: midweek (from Wednesday) a report on the week so
-- far; the full report (Sunday after the day's tasks, or Monday) replaces it
-- in the same row.

alter table public.weekly_reports
  add column if not exists is_interim boolean not null default false,
  add column if not exists through date;
