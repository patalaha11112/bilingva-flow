-- Level test: a bigger sentence bank (6 sentences per sublevel and step).
-- variant = bank offset + copy * 2 + plus, so it needs more than 0–9.
alter table public.placement_items drop constraint if exists placement_items_variant_check;
alter table public.placement_items add constraint placement_items_variant_check check (variant between 0 and 99);
