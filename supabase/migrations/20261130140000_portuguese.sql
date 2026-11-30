-- ============================================
-- Portuguese (Brazilian) as a learning language.
-- Run as is (no transaction block). Re-running is safe.
-- ============================================

alter type public.learning_lang add value if not exists 'pt';
