-- The exercise is renamed (owner's decision 2026-12-07): "Round trip" → the
-- Bidirectional Translation Method (in the app: "Метод двойного перевода", the
-- tab is just "Перевод"). Code and locales change in the same commit; this
-- renames it in the English site texts already stored in the database (pages
-- edited in the admin, the blog article about the method). Only exact phrases
-- are replaced; the rest of the wording is left to edit in the admin. Safe to run again.

begin;

update public.site_pages
set content = replace(replace(replace(replace(replace(content::text,
  'Round trip · translate back', 'Bidirectional translation · translate back'),
  'Why the round trip works', 'Why bidirectional translation works'),
  'Round trip practice', 'Bidirectional translation practice'),
  'More sentences and round trips every day', 'More sentences and bidirectional translations every day'),
  'Try the round trip yourself', 'Try bidirectional translation yourself')::jsonb
where content::text ilike '%round trip%';

update public.site_posts
set body = replace(body, 'In the app the exercise is called **Round trip**', 'In the app the exercise is called the **Bidirectional Translation Method**')
where body like '%In the app the exercise is called **Round trip**%';

commit;
