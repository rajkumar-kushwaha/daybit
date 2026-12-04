-- Requires the Phase 1 write cutover and the Phase 2 import migration.
begin;

create schema daybit_private;
revoke all on schema daybit_private from public, anon, authenticated;
grant usage on schema daybit_private to authenticated;

alter table public.habit_sync_accounts add column data_epoch integer not null default 0;

create function daybit_private.live_account(account_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(account_id = auth.uid(), false) and exists (
    select 1 from auth.sessions s
    where s.user_id = account_id and s.id::text = (auth.jwt()->>'session_id')
      and (s.not_after is null or s.not_after > now())
  );
$$;
revoke all on function daybit_private.live_account(uuid) from public, anon, authenticated;
grant execute on function daybit_private.live_account(uuid) to authenticated;

create function daybit_private.require_account(account_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if account_id is null or account_id is distinct from auth.uid() then
    raise exception 'Wrong habit account' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.users where id = account_id) then
    raise exception 'Daybit account no longer exists' using errcode = 'P0002';
  end if;
  if not daybit_private.live_account(account_id) then
    raise exception 'A live session is required' using errcode = '42501';
  end if;
end;
$$;
revoke all on function daybit_private.require_account(uuid) from public, anon, authenticated;

drop policy if exists "Users can view own habits" on public.habits;
create policy "Users can view own habits" on public.habits for select to authenticated
  using ((select auth.uid()) = user_id and daybit_private.live_account(user_id));
drop policy if exists "Users can insert own habits" on public.habits;
drop policy if exists "Users can update own habits" on public.habits;
drop policy if exists "Users can delete own habits" on public.habits;

-- Keep the existing atomic operations and retry receipts behind session and
-- generation checks. Calling the old endpoints without an epoch works only
-- until the first reset of that account.
alter function public.apply_habit_operation(uuid, uuid, jsonb) set schema daybit_private;
alter function public.import_guest_habits(uuid, uuid, jsonb) set schema daybit_private;
revoke all on function daybit_private.apply_habit_operation(uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function daybit_private.import_guest_habits(uuid, uuid, jsonb) from public, anon, authenticated;

create function daybit_private.apply_workspace_operation(account_id uuid, operation_id uuid, operation jsonb)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  current_epoch integer;
begin
  perform daybit_private.require_account(account_id);
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(account_id::text, 0));
  perform daybit_private.require_account(account_id);
  select data_epoch into current_epoch from public.habit_sync_accounts where user_id = account_id;
  if coalesce(operation->'epoch', '0'::jsonb) is distinct from to_jsonb(coalesce(current_epoch, 0)) then
    return 'reset';
  end if;
  if operation->>'kind' = 'importGuest' then
    return daybit_private.import_guest_habits(account_id, operation_id, operation - 'epoch');
  end if;
  return daybit_private.apply_habit_operation(account_id, operation_id, operation - 'epoch');
end;
$$;
revoke all on function daybit_private.apply_workspace_operation(uuid, uuid, jsonb) from public, anon, authenticated;

create function public.apply_habit_operation(account_id uuid, operation_id uuid, operation jsonb)
returns text language sql security definer set search_path = ''
as $$ select daybit_private.apply_workspace_operation(account_id, operation_id, operation); $$;
create function public.import_guest_habits(account_id uuid, operation_id uuid, operation jsonb)
returns text language sql security definer set search_path = ''
as $$ select daybit_private.apply_workspace_operation(account_id, operation_id, operation); $$;

create function public.read_habit_workspace(account_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform daybit_private.require_account(account_id);
  return jsonb_build_object(
    'epoch', coalesce((select data_epoch from public.habit_sync_accounts where user_id = account_id), 0),
    'habits', coalesce((select jsonb_agg(to_jsonb(h) - 'user_id' order by h.created_at desc, h.id)
      from public.habits h where h.user_id = account_id), '[]'::jsonb)
  );
end;
$$;

create function public.erase_daybit_data(account_id uuid, expected_epoch integer, confirmation text)
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  next_epoch integer;
begin
  perform daybit_private.require_account(account_id);
  if confirmation is distinct from 'DELETE HABIT DATA' then
    raise exception 'Deletion confirmation required' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(account_id::text, 0));
  perform daybit_private.require_account(account_id);
  insert into public.habit_sync_accounts (user_id) values (account_id) on conflict do nothing;
  update public.habit_sync_accounts set data_epoch = data_epoch + 1
    where user_id = account_id and data_epoch = expected_epoch returning data_epoch into next_epoch;
  if not found then
    raise exception 'The workspace has changed. Refresh and try again.' using errcode = '40001';
  end if;
  delete from public.habits where user_id = account_id;
  delete from public.habit_sync_receipts where user_id = account_id;
  return next_epoch;
end;
$$;

create function public.erase_daybit_account(account_id uuid, confirmation text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform daybit_private.require_account(account_id);
  if confirmation is distinct from 'DELETE ACCOUNT' then
    raise exception 'Deletion confirmation required' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(account_id::text, 0));
  perform daybit_private.require_account(account_id);
  -- Auth sessions and DAYBIT rows are removed by foreign-key cascades.
  delete from auth.users where id = account_id;
end;
$$;

create table public.daybit_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('bug', 'feature')),
  message text not null check (char_length(message) between 10 and 2000),
  created_at timestamptz not null default now()
);
create index daybit_feedback_sender_time on public.daybit_feedback (user_id, created_at desc);
alter table public.daybit_feedback enable row level security;
revoke all on public.daybit_feedback from public, anon, authenticated;

create function public.submit_daybit_feedback(account_id uuid, kind text, message text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  ticket uuid;
begin
  perform daybit_private.require_account(account_id);
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(account_id::text, 0));
  perform daybit_private.require_account(account_id);
  if (select count(*) from public.daybit_feedback where user_id = account_id and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Feedback limit reached. Try again later.' using errcode = 'P0001';
  end if;
  insert into public.daybit_feedback (user_id, kind, message)
    values (account_id, kind, btrim(message)) returning id into ticket;
  return ticket;
end;
$$;

revoke all on function public.apply_habit_operation(uuid, uuid, jsonb), public.import_guest_habits(uuid, uuid, jsonb),
  public.read_habit_workspace(uuid), public.erase_daybit_data(uuid, integer, text),
  public.erase_daybit_account(uuid, text), public.submit_daybit_feedback(uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.apply_habit_operation(uuid, uuid, jsonb), public.import_guest_habits(uuid, uuid, jsonb),
  public.read_habit_workspace(uuid), public.erase_daybit_data(uuid, integer, text),
  public.erase_daybit_account(uuid, text), public.submit_daybit_feedback(uuid, text, text) to authenticated;

commit;
