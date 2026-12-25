-- Aisha AI: Create/Fix public.memories table with exact required columns & RLS
-- Migration 009 — Safe & idempotent. Run in Supabase SQL Editor.

-- 1. Create reusable updated_at trigger helper if not already present
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 2. Create public.memories table if missing (with `is_pinned` column)
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  memory_type text not null default 'Personal Information' check (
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
  ),
  memory_content text not null,
  importance integer not null default 3 check (importance between 1 and 5),
  is_pinned boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 3. If an older migration created `pinned`, rename it safely to `is_pinned`
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'memories'
      and column_name = 'pinned'
  ) and not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'memories'
      and column_name = 'is_pinned'
  ) then
    alter table public.memories rename column pinned to is_pinned;
  end if;
end $$;

-- 4. Ensure indexes exist
drop index if exists idx_memories_user_importance_created;
create index if not exists idx_memories_user_is_pinned_importance_created
  on public.memories (user_id, is_pinned desc, importance desc, created_at desc);

create index if not exists idx_memories_user_type
  on public.memories (user_id, memory_type);

-- 5. Updated-at trigger
drop trigger if exists set_memories_updated_at on public.memories;
create trigger set_memories_updated_at
  before update on public.memories
  for each row
  execute function public.handle_updated_at();

-- 6. Strictly enable Row Level Security (RLS)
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

-- 7. Tell PostgREST to reload its schema cache immediately
notify pgrst, 'reload schema';
