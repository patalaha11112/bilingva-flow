-- ============================================
-- German as an interface language and as a learning language.
-- Run as is (no transaction block: a new enum value cannot be used in the
-- transaction that adds it). Re-running is safe.
-- ============================================

alter type public.interface_lang add value if not exists 'de';
alter type public.learning_lang  add value if not exists 'de';
