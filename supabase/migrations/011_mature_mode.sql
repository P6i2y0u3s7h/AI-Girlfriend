-- ============================================================================
-- Migration 011: Mature Conversation Mode (18+) preference
-- Default: FALSE (explicit opt-in with 18+ confirmation required in UI).
-- Safe to run multiple times (idempotent).
-- ============================================================================

alter table public.user_preferences
  add column if not exists mature_mode_enabled boolean not null default false;

notify pgrst, 'reload schema';
