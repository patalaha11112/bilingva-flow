-- Extra essay ("write one more"): its own topic and words, written for the
-- learner (their mistakes, the essay they just wrote). Kept on the set so a
-- new one is made only after the previous one was written.
-- { topic, words: [{text, translation}], created_at }

alter table public.sentence_sets
  add column if not exists bonus_essay jsonb;
