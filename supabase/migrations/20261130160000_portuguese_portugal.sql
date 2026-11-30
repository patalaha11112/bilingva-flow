-- ============================================
-- European Portuguese as a learning language ('pt' is Brazilian).
-- Run as is (no transaction block). Re-running is safe.
-- ============================================

alter type public.learning_lang add value if not exists 'pt-PT';
