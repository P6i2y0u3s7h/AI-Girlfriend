-- Aisha AI: Emotional Intelligence & Mood Tracking updates
-- Migration 005 — Requires 001, 002, 003, and 004 to be executed first.

-- 1. Expand mood_history CHECK constraint to support all 9 emotional mood categories
alter table public.mood_history
  drop constraint if exists mood_history_mood_check;

alter table public.mood_history
  add constraint mood_history_mood_check check (
    mood in (
      'happy',
      'sad',
      'lonely',
      'angry',
      'excited',
      'bored',
      'stressed',
      'romantic',
      'neutral',
      -- Legacy values retained for backward compatibility
      'affectionate',
      'calm',
      'playful',
      'thoughtful',
      'dreamy'
    )
  );

-- 2. Add mood_tracking_enabled flag to user_preferences so users can disable tracking anytime
alter table public.user_preferences
  add column if not exists mood_tracking_enabled boolean not null default true;
