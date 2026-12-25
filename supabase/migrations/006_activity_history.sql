-- Aisha AI: Activity History table with RLS
-- Migration 006 — Requires 001–005 to be executed first.

create table if not exists public.activity_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  activity_key text not null check (
    activity_key in (
      'truth_or_dare',
      'would_you_rather',
      'guess_the_song',
      'daily_questions',
      'romantic_quiz',
      'riddles',
      'storytelling',
      'mini_games',
      'daily_challenges'
    )
  ),
  activity_title text not null,
  prompt text not null,
  user_response text,
  ai_reply text,
  completed boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_activity_history_user_created
  on public.activity_history (user_id, created_at desc);

create index if not exists idx_activity_history_user_key
  on public.activity_history (user_id, activity_key);

alter table public.activity_history enable row level security;

drop policy if exists "Users can view own activity history" on public.activity_history;
create policy "Users can view own activity history"
  on public.activity_history for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own activity history" on public.activity_history;
create policy "Users can insert own activity history"
  on public.activity_history for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own activity history" on public.activity_history;
create policy "Users can delete own activity history"
  on public.activity_history for delete
  to authenticated
  using (auth.uid() = user_id);
