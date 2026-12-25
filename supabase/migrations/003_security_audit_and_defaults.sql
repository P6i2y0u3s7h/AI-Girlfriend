-- Aisha AI: Default user_preferences provisioning & conversation activity trigger
-- Migration 003 — Requires 001 and 002 to be executed first.

-- Automatically create a default user_preferences row when a user signs up
create or replace function public.handle_new_user_preferences()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_preferences on auth.users;
create trigger on_auth_user_created_preferences
  after insert on auth.users
  for each row
  execute function public.handle_new_user_preferences();

-- Backfill user_preferences for any existing auth users created before Migration 003
insert into public.user_preferences (user_id)
select id
from auth.users
on conflict (user_id) do nothing;

-- Bump conversations.updated_at automatically whenever a new message is inserted
create or replace function public.handle_new_message_bump_conversation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.conversations
  set updated_at = timezone('utc', now())
  where id = new.conversation_id
    and user_id = new.user_id;

  return new;
end;
$$;

drop trigger if exists on_message_inserted_bump_conversation on public.messages;
create trigger on_message_inserted_bump_conversation
  after insert on public.messages
  for each row
  execute function public.handle_new_message_bump_conversation();
