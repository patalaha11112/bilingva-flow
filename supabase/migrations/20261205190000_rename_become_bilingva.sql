-- The project is renamed: Bilingva Flow → Become Bilingva (owner's decision 2026-12-05).
-- Code and locales are renamed in the same change; this renames the brand in the texts
-- already stored in the database: site pages edited in the admin, blog articles and
-- promotions. Only rows that contain the old name change. Safe to run again.

begin;

-- Site pages: content is a jsonb map of field → text; rename inside the text form
update public.site_pages
set content = replace(replace(content::text, 'Bilingva Flow AI', 'Become Bilingva'), 'Bilingva Flow', 'Become Bilingva')::jsonb
where content::text like '%Bilingva Flow%';

-- Blog articles
update public.site_posts
set
  title           = replace(replace(title, 'Bilingva Flow AI', 'Become Bilingva'), 'Bilingva Flow', 'Become Bilingva'),
  excerpt         = replace(replace(excerpt, 'Bilingva Flow AI', 'Become Bilingva'), 'Bilingva Flow', 'Become Bilingva'),
  body            = replace(replace(body, 'Bilingva Flow AI', 'Become Bilingva'), 'Bilingva Flow', 'Become Bilingva'),
  seo_title       = replace(replace(seo_title, 'Bilingva Flow AI', 'Become Bilingva'), 'Bilingva Flow', 'Become Bilingva'),
  seo_description = replace(replace(seo_description, 'Bilingva Flow AI', 'Become Bilingva'), 'Bilingva Flow', 'Become Bilingva')
where title like '%Bilingva Flow%'
   or excerpt like '%Bilingva Flow%'
   or body like '%Bilingva Flow%'
   or seo_title like '%Bilingva Flow%'
   or seo_description like '%Bilingva Flow%';

-- Promotions shown to learners
update public.campaigns
set
  name      = replace(name, 'Bilingva Flow', 'Become Bilingva'),
  heading   = replace(heading, 'Bilingva Flow', 'Become Bilingva'),
  body      = replace(body, 'Bilingva Flow', 'Become Bilingva'),
  cta_label = replace(cta_label, 'Bilingva Flow', 'Become Bilingva')
where name like '%Bilingva Flow%'
   or heading like '%Bilingva Flow%'
   or body like '%Bilingva Flow%'
   or cta_label like '%Bilingva Flow%';

commit;
