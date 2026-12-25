-- Aisha AI: Intelligent Long-Term Memory System updates
-- Migration 004 — Requires 001, 002, and 003 to be executed first.

-- 1. Expand allowed memory_type values to cover all 8 memory categories
--    (retains legacy values temporarily so existing rows never break).
alter table public.memories
  drop constraint if exists memories_memory_type_check;

alter table public.memories
  add constraint memories_memory_type_check check (
    memory_type in (
      'Personal Information',
      'Favourite Things',
      'Hobbies',
      'Interests',
      'Important Dates',
      'User Preferences',
      'Important Events',
      'Conversation Context',
      -- Legacy aliases kept for compatibility
      'Milestone',
      'Favorite',
      'Quote',
      'Shared Moment',
      'Inside Joke',
      'Preference',
      'Fact'
    )
  );

-- 2. Add memory_enabled flag to user_preferences so users can disable memory anytime
alter table public.user_preferences
  add column if not exists memory_enabled boolean not null default true;
