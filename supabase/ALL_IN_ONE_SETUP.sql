-- ============================================================================
-- SEORINA AI — COMPLETE IDEMPOTENT SUPABASE DATABASE SETUP (ALL-IN-ONE)
-- Safe to paste & run once in: Supabase Dashboard -> SQL Editor -> New Query
--
-- Creates all 9 tables, foreign keys, indexes, triggers, Storage bucket,
-- and strict Row Level Security (RLS) policies — NEVER disables RLS.
-- Preserves any existing data and refreshes PostgREST schema cache at the end.
-- ============================================================================

-- Helper: reusable updated_at trigger function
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
-- 1. PROFILES
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text,
  email text not null,
  avatar_url text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select to authenticated using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert to authenticated with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles for each row
  execute function public.handle_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username, email, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'username', new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture', null)
  )
  on conflict (id) do update
    set email = excluded.email,
        avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url),
        updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users for each row
  execute function public.handle_new_user();

-- ============================================================================
-- 2. CONVERSATIONS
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
  before update on public.conversations for each row
  execute function public.handle_updated_at();

alter table public.conversations enable row level security;

drop policy if exists "Users can view own conversations" on public.conversations;
create policy "Users can view own conversations"
  on public.conversations for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can create own conversations" on public.conversations;
create policy "Users can create own conversations"
  on public.conversations for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update own conversations" on public.conversations;
create policy "Users can update own conversations"
  on public.conversations for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can delete own conversations" on public.conversations;
create policy "Users can delete own conversations"
  on public.conversations for delete to authenticated using (auth.uid() = user_id);

-- ============================================================================
-- 3. MESSAGES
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
  on public.messages for select to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "Users can insert own messages" on public.messages;
create policy "Users can insert own messages"
  on public.messages for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "Users can update own messages" on public.messages;
create policy "Users can update own messages"
  on public.messages for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "Users can delete own messages" on public.messages;
create policy "Users can delete own messages"
  on public.messages for delete to authenticated using (auth.uid() = user_id);

create or replace function public.handle_new_message_bump_conversation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.conversations
  set updated_at = timezone('utc', now())
  where id = new.conversation_id and user_id = new.user_id;
  return new;
end;
$$;

drop trigger if exists on_message_inserted_bump_conversation on public.messages;
create trigger on_message_inserted_bump_conversation
  after insert on public.messages for each row
  execute function public.handle_new_message_bump_conversation();

-- ============================================================================
-- 4. MEMORIES (matches frontend: `is_pinned`)
-- ============================================================================
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  memory_type text not null default 'Personal Information' check (
    memory_type in (
      'Personal Information', 'Favourite Things', 'Hobbies', 'Interests',
      'Important Dates', 'User Preferences', 'Important Events', 'Conversation Context',
      'Milestone', 'Favorite', 'Quote', 'Shared Moment', 'Inside Joke', 'Preference', 'Fact'
    )
  ),
  memory_content text not null,
  importance integer not null default 3 check (importance between 1 and 5),
  is_pinned boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Safe rename if an older table used `pinned`
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'memories' and column_name = 'pinned'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'memories' and column_name = 'is_pinned'
  ) then
    alter table public.memories rename column pinned to is_pinned;
  end if;
end $$;

create index if not exists idx_memories_user_is_pinned_importance_created
  on public.memories (user_id, is_pinned desc, importance desc, created_at desc);

create index if not exists idx_memories_user_type
  on public.memories (user_id, memory_type);

drop trigger if exists set_memories_updated_at on public.memories;
create trigger set_memories_updated_at
  before update on public.memories for each row
  execute function public.handle_updated_at();

alter table public.memories enable row level security;

drop policy if exists "Users can view own memories" on public.memories;
create policy "Users can view own memories"
  on public.memories for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can create own memories" on public.memories;
create policy "Users can create own memories"
  on public.memories for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update own memories" on public.memories;
create policy "Users can update own memories"
  on public.memories for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can delete own memories" on public.memories;
create policy "Users can delete own memories"
  on public.memories for delete to authenticated using (auth.uid() = user_id);

-- ============================================================================
-- 5. USER_PREFERENCES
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
  memory_enabled boolean not null default true,
  mood_tracking_enabled boolean not null default true,
  notifications_enabled boolean not null default false,
  greeting_frequency text not null default 'off'
    check (greeting_frequency in ('off', 'daily', 'twice_daily', 'weekly')),
  morning_greeting_enabled boolean not null default true,
  night_greeting_enabled boolean not null default true,
  daily_checkin_enabled boolean not null default true,
  love_notes_enabled boolean not null default true,
  birthday_reminders_enabled boolean not null default true,
  birthday_date date,
  mature_mode_enabled boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists set_user_preferences_updated_at on public.user_preferences;
create trigger set_user_preferences_updated_at
  before update on public.user_preferences for each row
  execute function public.handle_updated_at();

alter table public.user_preferences enable row level security;

drop policy if exists "Users can view own preferences" on public.user_preferences;
create policy "Users can view own preferences"
  on public.user_preferences for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can create own preferences" on public.user_preferences;
create policy "Users can create own preferences"
  on public.user_preferences for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update own preferences" on public.user_preferences;
create policy "Users can update own preferences"
  on public.user_preferences for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can delete own preferences" on public.user_preferences;
create policy "Users can delete own preferences"
  on public.user_preferences for delete to authenticated using (auth.uid() = user_id);

create or replace function public.handle_new_user_preferences()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.user_preferences (user_id) values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_preferences on auth.users;
create trigger on_auth_user_created_preferences
  after insert on auth.users for each row
  execute function public.handle_new_user_preferences();

insert into public.user_preferences (user_id)
select id from auth.users
on conflict (user_id) do nothing;

-- ============================================================================
-- 6. MOOD_HISTORY
-- ============================================================================
create table if not exists public.mood_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  mood text not null check (
    mood in (
      'happy', 'sad', 'lonely', 'angry', 'excited', 'bored', 'stressed', 'romantic', 'neutral',
      'affectionate', 'calm', 'playful', 'thoughtful', 'dreamy'
    )
  ),
  note text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_mood_history_user_created
  on public.mood_history (user_id, created_at desc);

alter table public.mood_history enable row level security;

drop policy if exists "Users can view own mood history" on public.mood_history;
create policy "Users can view own mood history"
  on public.mood_history for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can insert own mood history" on public.mood_history;
create policy "Users can insert own mood history"
  on public.mood_history for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can delete own mood history" on public.mood_history;
create policy "Users can delete own mood history"
  on public.mood_history for delete to authenticated using (auth.uid() = user_id);

-- ============================================================================
-- 7. DIARY_ENTRIES
-- ============================================================================
create table if not exists public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  content text not null,
  mood text not null default 'neutral' check (
    mood in (
      'happy', 'sad', 'lonely', 'angry', 'excited', 'bored', 'stressed', 'romantic', 'neutral',
      'affectionate', 'calm', 'playful', 'thoughtful', 'dreamy'
    )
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
  before update on public.diary_entries for each row
  execute function public.handle_updated_at();

alter table public.diary_entries enable row level security;

drop policy if exists "Users can view own diary entries" on public.diary_entries;
create policy "Users can view own diary entries"
  on public.diary_entries for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can create own diary entries" on public.diary_entries;
create policy "Users can create own diary entries"
  on public.diary_entries for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update own diary entries" on public.diary_entries;
create policy "Users can update own diary entries"
  on public.diary_entries for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can delete own diary entries" on public.diary_entries;
create policy "Users can delete own diary entries"
  on public.diary_entries for delete to authenticated using (auth.uid() = user_id);

-- ============================================================================
-- 8. CALL_HISTORY
-- ============================================================================
create table if not exists public.call_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'Voice session',
  voice_preset text not null default 'Velvet Dusk',
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  mood text not null default 'calm' check (
    mood in (
      'happy', 'sad', 'lonely', 'angry', 'excited', 'bored', 'stressed', 'romantic', 'neutral',
      'affectionate', 'calm', 'playful', 'thoughtful', 'dreamy'
    )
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
  on public.call_history for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can insert own call history" on public.call_history;
create policy "Users can insert own call history"
  on public.call_history for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update own call history" on public.call_history;
create policy "Users can update own call history"
  on public.call_history for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can delete own call history" on public.call_history;
create policy "Users can delete own call history"
  on public.call_history for delete to authenticated using (auth.uid() = user_id);

-- ============================================================================
-- 9. ACTIVITY_HISTORY
-- ============================================================================
create table if not exists public.activity_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  activity_key text not null check (
    activity_key in (
      'truth_or_dare', 'would_you_rather', 'guess_the_song', 'daily_questions',
      'romantic_quiz', 'riddles', 'storytelling', 'mini_games', 'daily_challenges'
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
  on public.activity_history for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can insert own activity history" on public.activity_history;
create policy "Users can insert own activity history"
  on public.activity_history for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can delete own activity history" on public.activity_history;
create policy "Users can delete own activity history"
  on public.activity_history for delete to authenticated using (auth.uid() = user_id);

-- ============================================================================
-- 10. STORAGE BUCKET: AVATARS (per-user folder RLS)
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists "Public avatar read access" on storage.objects;
create policy "Public avatar read access"
  on storage.objects for select using (bucket_id = 'avatars');

drop policy if exists "Users can upload own avatar" on storage.objects;
create policy "Users can upload own avatar"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can update own avatar" on storage.objects;
create policy "Users can update own avatar"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can delete own avatar" on storage.objects;
create policy "Users can delete own avatar"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================================
-- 11. XP, RELATIONSHIP LEVELS, DAILY STREAK & REWARD HISTORY
-- ============================================================================
create or replace function public.calculate_level_from_xp(p_total_xp integer)
returns integer
language plpgsql
immutable
as $$
declare
  v_xp integer := greatest(coalesce(p_total_xp, 0), 0);
  v_level integer := 1;
  v_required integer;
begin
  loop
    v_required := case v_level
      when 1 then 100
      when 2 then 150
      when 3 then 200
      when 4 then 250
      when 5 then 300
      when 6 then 400
      when 7 then 500
      else 600 + (v_level - 8) * 100
    end;
    exit when v_xp < v_required;
    v_xp := v_xp - v_required;
    v_level := v_level + 1;
  end loop;
  return v_level;
end;
$$;

create table if not exists public.user_bond_stats (
  user_id uuid primary key references auth.users (id) on delete cascade,
  total_xp integer not null default 0 check (total_xp >= 0),
  current_level integer not null default 1 check (current_level >= 1),
  current_streak integer not null default 0 check (current_streak >= 0),
  longest_streak integer not null default 0 check (longest_streak >= 0),
  last_activity_date date,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists set_user_bond_stats_updated_at on public.user_bond_stats;
create trigger set_user_bond_stats_updated_at
  before update on public.user_bond_stats for each row
  execute function public.handle_updated_at();

alter table public.user_bond_stats enable row level security;

drop policy if exists "Users can view own bond stats" on public.user_bond_stats;
create policy "Users can view own bond stats"
  on public.user_bond_stats for select to authenticated
  using (auth.uid() = user_id);

create table if not exists public.xp_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  activity_type text not null check (
    activity_type in (
      'daily_login',
      'first_chat',
      'daily_checkin',
      'voice_call',
      'save_memory',
      'complete_activity'
    )
  ),
  earned_xp integer not null check (earned_xp > 0),
  activity_date date not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, activity_type, activity_date)
);

create index if not exists idx_xp_events_user_created
  on public.xp_events (user_id, created_at desc);

create index if not exists idx_xp_events_user_date
  on public.xp_events (user_id, activity_date desc);

alter table public.xp_events enable row level security;

drop policy if exists "Users can view own xp events" on public.xp_events;
create policy "Users can view own xp events"
  on public.xp_events for select to authenticated
  using (auth.uid() = user_id);

create or replace function public.award_xp(
  p_activity_type text,
  p_local_date date default current_date,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_date date := coalesce(p_local_date, current_date);
  v_xp_amount integer;
  v_duration integer;
  v_inserted_id uuid;
  v_stats public.user_bond_stats%rowtype;
  v_old_level integer := 1;
  v_new_level integer := 1;
  v_new_streak integer := 1;
  v_new_longest integer := 1;
  v_milestone integer := null;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if abs(v_date - current_date) > 1 then
    v_date := current_date;
  end if;

  v_xp_amount := case p_activity_type
    when 'daily_login' then 5
    when 'first_chat' then 10
    when 'daily_checkin' then 15
    when 'voice_call' then 20
    when 'save_memory' then 5
    when 'complete_activity' then 10
    else null
  end;

  if v_xp_amount is null then
    raise exception 'Invalid activity_type: %', p_activity_type;
  end if;

  if p_activity_type = 'voice_call' then
    v_duration := coalesce((p_metadata->>'duration_seconds')::integer, 0);
    if v_duration < 30 then
      select * into v_stats from public.user_bond_stats where user_id = v_user_id;
      return jsonb_build_object(
        'awarded', false,
        'reason', 'min_duration_not_met',
        'earned_xp', 0,
        'leveled_up', false,
        'milestone_reached', null,
        'total_xp', coalesce(v_stats.total_xp, 0),
        'current_level', coalesce(v_stats.current_level, 1),
        'current_streak', coalesce(v_stats.current_streak, 0),
        'longest_streak', coalesce(v_stats.longest_streak, 0),
        'last_activity_date', v_stats.last_activity_date
      );
    end if;
  end if;

  insert into public.user_bond_stats (user_id)
  values (v_user_id)
  on conflict (user_id) do nothing;

  select * into v_stats
  from public.user_bond_stats
  where user_id = v_user_id
  for update;

  v_old_level := v_stats.current_level;

  insert into public.xp_events (user_id, activity_type, earned_xp, activity_date, metadata)
  values (v_user_id, p_activity_type, v_xp_amount, v_date, coalesce(p_metadata, '{}'::jsonb))
  on conflict (user_id, activity_type, activity_date) do nothing
  returning id into v_inserted_id;

  if v_inserted_id is null then
    if v_stats.last_activity_date is not null and v_stats.last_activity_date < (v_date - 1) then
      update public.user_bond_stats
      set current_streak = 0
      where user_id = v_user_id
      returning * into v_stats;
    end if;

    return jsonb_build_object(
      'awarded', false,
      'reason', 'already_awarded_today',
      'earned_xp', 0,
      'leveled_up', false,
      'milestone_reached', null,
      'total_xp', v_stats.total_xp,
      'current_level', v_stats.current_level,
      'current_streak', v_stats.current_streak,
      'longest_streak', v_stats.longest_streak,
      'last_activity_date', v_stats.last_activity_date
    );
  end if;

  if v_stats.last_activity_date is null then
    v_new_streak := 1;
  elsif v_stats.last_activity_date = v_date then
    v_new_streak := greatest(v_stats.current_streak, 1);
  elsif v_stats.last_activity_date = (v_date - 1) then
    v_new_streak := v_stats.current_streak + 1;
  else
    v_new_streak := 1;
  end if;

  v_new_longest := greatest(v_stats.longest_streak, v_new_streak);
  v_new_level := public.calculate_level_from_xp(v_stats.total_xp + v_xp_amount);

  if v_new_streak <> v_stats.current_streak and v_new_streak in (7, 14, 30, 50, 100) then
    v_milestone := v_new_streak;
  end if;

  update public.user_bond_stats
  set
    total_xp = v_stats.total_xp + v_xp_amount,
    current_level = v_new_level,
    current_streak = v_new_streak,
    longest_streak = v_new_longest,
    last_activity_date = case
      when v_stats.last_activity_date is null or v_date > v_stats.last_activity_date
        then v_date
      else v_stats.last_activity_date
    end
  where user_id = v_user_id
  returning * into v_stats;

  return jsonb_build_object(
    'awarded', true,
    'earned_xp', v_xp_amount,
    'event_id', v_inserted_id,
    'activity_type', p_activity_type,
    'leveled_up', v_new_level > v_old_level,
    'old_level', v_old_level,
    'milestone_reached', v_milestone,
    'total_xp', v_stats.total_xp,
    'current_level', v_stats.current_level,
    'current_streak', v_stats.current_streak,
    'longest_streak', v_stats.longest_streak,
    'last_activity_date', v_stats.last_activity_date
  );
end;
$$;

grant execute on function public.award_xp(text, date, jsonb) to authenticated;

-- ============================================================================
-- 12. REFRESH POSTGREST SCHEMA CACHE IMMEDIATELY
-- ============================================================================
notify pgrst, 'reload schema';
