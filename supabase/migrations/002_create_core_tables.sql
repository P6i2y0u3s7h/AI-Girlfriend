-- Aisha AI: Core application tables, foreign keys, indexes, triggers, and RLS policies
-- Migration 002 — Requires 001_create_profiles.sql to be executed first.

-- Reusable updated_at trigger helper
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ============================================================================
-- 1. CONVERSATIONS
-- ============================================================================
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'New conversation',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_conversations_user_id_updated
  on public.conversations (user_id, updated_at desc);

drop trigger if exists set_conversations_updated_at on public.conversations;
create trigger set_conversations_updated_at
  before update on public.conversations
  for each row
  execute function public.handle_updated_at();

alter table public.conversations enable row level security;

drop policy if exists "Users can view own conversations" on public.conversations;
create policy "Users can view own conversations"
  on public.conversations for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create own conversations" on public.conversations;
create policy "Users can create own conversations"
  on public.conversations for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own conversations" on public.conversations;
create policy "Users can update own conversations"
  on public.conversations for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own conversations" on public.conversations;
create policy "Users can delete own conversations"
  on public.conversations for delete
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- 2. MESSAGES
-- ============================================================================
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_messages_conversation_created
  on public.messages (conversation_id, created_at asc);

create index if not exists idx_messages_user_id_created
  on public.messages (user_id, created_at desc);

alter table public.messages enable row level security;

drop policy if exists "Users can view own messages" on public.messages;
create policy "Users can view own messages"
  on public.messages for select
  to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1
      from public.conversations c
      where c.id = messages.conversation_id
        and c.user_id = auth.uid()
    )
  );

drop policy if exists "Users can insert own messages" on public.messages;
create policy "Users can insert own messages"
  on public.messages for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.conversations c
      where c.id = messages.conversation_id
        and c.user_id = auth.uid()
    )
  );

drop policy if exists "Users can update own messages" on public.messages;
create policy "Users can update own messages"
  on public.messages for update
  to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.conversations c
      where c.id = messages.conversation_id
        and c.user_id = auth.uid()
    )
  );

drop policy if exists "Users can delete own messages" on public.messages;
create policy "Users can delete own messages"
  on public.messages for delete
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- 3. MEMORIES
-- ============================================================================
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  memory_type text not null default 'Shared Moment' check (
    memory_type in ('Milestone', 'Favorite', 'Quote', 'Shared Moment', 'Inside Joke', 'Preference', 'Fact')
  ),
  memory_content text not null,
  importance smallint not null default 3 check (importance between 1 and 5),
  pinned boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_memories_user_importance_created
  on public.memories (user_id, pinned desc, importance desc, created_at desc);

create index if not exists idx_memories_user_type
  on public.memories (user_id, memory_type);

drop trigger if exists set_memories_updated_at on public.memories;
create trigger set_memories_updated_at
  before update on public.memories
  for each row
  execute function public.handle_updated_at();

alter table public.memories enable row level security;

drop policy if exists "Users can view own memories" on public.memories;
create policy "Users can view own memories"
  on public.memories for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create own memories" on public.memories;
create policy "Users can create own memories"
  on public.memories for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own memories" on public.memories;
create policy "Users can update own memories"
  on public.memories for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own memories" on public.memories;
create policy "Users can delete own memories"
  on public.memories for delete
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- 4. USER_PREFERENCES
-- ============================================================================
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  language text not null default 'en',
  personality jsonb not null default '{
    "archetype": "Romantic Dreamer",
    "warmth": 82,
    "playfulness": 68,
    "empathy": 90,
    "curiosity": 76,
    "poeticTone": 62,
    "responseLength": "Balanced"
  }'::jsonb,
  voice_preference text not null default 'Velvet Dusk',
  theme text not null default 'dark' check (theme in ('dark', 'midnight', 'light')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists set_user_preferences_updated_at on public.user_preferences;
create trigger set_user_preferences_updated_at
  before update on public.user_preferences
  for each row
  execute function public.handle_updated_at();

alter table public.user_preferences enable row level security;

drop policy if exists "Users can view own preferences" on public.user_preferences;
create policy "Users can view own preferences"
  on public.user_preferences for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create own preferences" on public.user_preferences;
create policy "Users can create own preferences"
  on public.user_preferences for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own preferences" on public.user_preferences;
create policy "Users can update own preferences"
  on public.user_preferences for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own preferences" on public.user_preferences;
create policy "Users can delete own preferences"
  on public.user_preferences for delete
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- 5. MOOD_HISTORY
-- ============================================================================
create table if not exists public.mood_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  mood text not null check (
    mood in ('affectionate', 'calm', 'playful', 'thoughtful', 'dreamy', 'excited')
  ),
  note text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_mood_history_user_created
  on public.mood_history (user_id, created_at desc);

alter table public.mood_history enable row level security;

drop policy if exists "Users can view own mood history" on public.mood_history;
create policy "Users can view own mood history"
  on public.mood_history for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own mood history" on public.mood_history;
create policy "Users can insert own mood history"
  on public.mood_history for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own mood history" on public.mood_history;
create policy "Users can delete own mood history"
  on public.mood_history for delete
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- 6. DIARY_ENTRIES
-- ============================================================================
create table if not exists public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  content text not null,
  mood text not null default 'calm' check (
    mood in ('affectionate', 'calm', 'playful', 'thoughtful', 'dreamy', 'excited')
  ),
  tags text[] not null default '{}',
  author text not null default 'user' check (author in ('user', 'assistant')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_diary_entries_user_created
  on public.diary_entries (user_id, created_at desc);

create index if not exists idx_diary_entries_tags_gin
  on public.diary_entries using gin (tags);

drop trigger if exists set_diary_entries_updated_at on public.diary_entries;
create trigger set_diary_entries_updated_at
  before update on public.diary_entries
  for each row
  execute function public.handle_updated_at();

alter table public.diary_entries enable row level security;

drop policy if exists "Users can view own diary entries" on public.diary_entries;
create policy "Users can view own diary entries"
  on public.diary_entries for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create own diary entries" on public.diary_entries;
create policy "Users can create own diary entries"
  on public.diary_entries for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own diary entries" on public.diary_entries;
create policy "Users can update own diary entries"
  on public.diary_entries for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own diary entries" on public.diary_entries;
create policy "Users can delete own diary entries"
  on public.diary_entries for delete
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- 7. CALL_HISTORY
-- ============================================================================
create table if not exists public.call_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'Voice session',
  voice_preset text not null default 'Velvet Dusk',
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  mood text not null default 'calm' check (
    mood in ('affectionate', 'calm', 'playful', 'thoughtful', 'dreamy', 'excited')
  ),
  started_at timestamptz not null default timezone('utc', now()),
  ended_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_call_history_user_started
  on public.call_history (user_id, started_at desc);

alter table public.call_history enable row level security;

drop policy if exists "Users can view own call history" on public.call_history;
create policy "Users can view own call history"
  on public.call_history for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own call history" on public.call_history;
create policy "Users can insert own call history"
  on public.call_history for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own call history" on public.call_history;
create policy "Users can update own call history"
  on public.call_history for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own call history" on public.call_history;
create policy "Users can delete own call history"
  on public.call_history for delete
  to authenticated
  using (auth.uid() = user_id);
