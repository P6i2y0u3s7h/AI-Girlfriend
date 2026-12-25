-- ============================================================================
-- Migration 010: XP, Relationship Levels, Daily Streak & Reward History
-- Safe to run multiple times (idempotent).
-- ============================================================================

-- 1. Progressive level calculator (matches frontend src/services/bondService.ts)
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

-- 2. USER_BOND_STATS (one row per authenticated user)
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

-- Read-only for authenticated users (mutations only happen via SECURITY DEFINER RPC)
drop policy if exists "Users can view own bond stats" on public.user_bond_stats;
create policy "Users can view own bond stats"
  on public.user_bond_stats for select to authenticated
  using (auth.uid() = user_id);

-- 3. XP_EVENTS (immutable ledger with daily uniqueness per activity)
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

-- 4. Server-validated RPC to award XP and update consecutive-day streak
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

  -- Prevent far-future or back-dated farming while supporting all global timezones
  if abs(v_date - current_date) > 1 then
    v_date := current_date;
  end if;

  -- Authoritative server-side XP reward table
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

  -- Voice call requires minimum duration (30 seconds)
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

  -- Ensure stats row exists
  insert into public.user_bond_stats (user_id)
  values (v_user_id)
  on conflict (user_id) do nothing;

  select * into v_stats
  from public.user_bond_stats
  where user_id = v_user_id
  for update;

  v_old_level := v_stats.current_level;

  -- Prevent duplicate reward for same (user, activity_type, local calendar day)
  insert into public.xp_events (user_id, activity_type, earned_xp, activity_date, metadata)
  values (v_user_id, p_activity_type, v_xp_amount, v_date, coalesce(p_metadata, '{}'::jsonb))
  on conflict (user_id, activity_type, activity_date) do nothing
  returning id into v_inserted_id;

  if v_inserted_id is null then
    -- Check if streak needs reset after missed calendar days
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

  -- Consecutive-day streak calculation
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

notify pgrst, 'reload schema';
