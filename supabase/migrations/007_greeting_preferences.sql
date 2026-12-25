-- Aisha AI: Daily Greetings & opt-in notification preferences
-- Migration 007 — Requires 001–006 to be executed first.
-- All notification flags are opt-in (disabled by default) to prevent unsolicited notifications.

alter table public.user_preferences
  add column if not exists notifications_enabled boolean not null default false,
  add column if not exists greeting_frequency text not null default 'off'
    check (greeting_frequency in ('off', 'daily', 'twice_daily', 'weekly')),
  add column if not exists morning_greeting_enabled boolean not null default true,
  add column if not exists night_greeting_enabled boolean not null default true,
  add column if not exists daily_checkin_enabled boolean not null default true,
  add column if not exists love_notes_enabled boolean not null default true,
  add column if not exists birthday_reminders_enabled boolean not null default true,
  add column if not exists birthday_date date;
