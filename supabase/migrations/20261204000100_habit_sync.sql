-- Apply after the existing habits schema. Existing habit rows are untouched.
begin;

create table public.habit_sync_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table public.habit_sync_receipts (
  user_id uuid references auth.users(id) on delete cascade,
  operation_id uuid,
  request jsonb not null,
  outcome text not null,
  primary key (user_id, operation_id)
);

alter table public.habit_sync_accounts enable row level security;
alter table public.habit_sync_receipts enable row level security;
revoke all on public.habit_sync_accounts, public.habit_sync_receipts from public, anon, authenticated;

-- Include previously empty accounts. Only an account created after this
-- migration can automatically import a known guest workspace.
insert into public.habit_sync_accounts (user_id)
select id from auth.users;

create function public.apply_habit_operation(
  account_id uuid, operation_id uuid, operation jsonb
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  kind text := operation->>'kind';
  habit_id text := operation->>'habitId';
  habit jsonb := operation->'habit';
  date_key text := operation->>'date';
  outcome text := 'applied';
  receipt public.habit_sync_receipts%rowtype;
begin
  if owner_id is null or owner_id is distinct from account_id then
    raise exception 'Wrong habit account' using errcode = '42501';
  end if;
  if operation_id is null or jsonb_typeof(operation) is distinct from 'object' then
    raise exception 'Invalid habit operation' using errcode = '22023';
  end if;

  -- Serialize operations for this account, including initialization and receipt
  -- creation. A retry cannot race the original request.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 0));
  select r.* into receipt from public.habit_sync_receipts r
    where r.user_id = owner_id and r.operation_id = apply_habit_operation.operation_id;
  if found then
    if receipt.request is distinct from operation then
      raise exception 'Habit operation ID already used' using errcode = '22023';
    end if;
    return receipt.outcome;
  end if;

  if kind = 'initialize' then
    if jsonb_typeof(operation->'habits') is distinct from 'array' then
      raise exception 'Invalid starter habits' using errcode = '22023';
    end if;
    insert into public.habit_sync_accounts (user_id) values (owner_id)
      on conflict do nothing;
    if found and not exists (select 1 from public.habits where user_id = owner_id) then
      insert into public.habits
        (user_id, id, name, category, emoji, color, target_per_month, description, created_at, completions)
      select owner_id, h.id, h.name, h.category, h.emoji, h.color, h."targetPerMonth",
        h.description, h."createdAt", coalesce(h.completions, '{}'::jsonb)
      from jsonb_to_recordset(operation->'habits') as h(
        id text, name text, category text, emoji text, color text, "targetPerMonth" integer,
        description text, "createdAt" timestamptz, completions jsonb
      );
    end if;
  elsif kind = 'checkin' then
    if date_key is null or date_key !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      or jsonb_typeof(operation->'completed') is distinct from 'boolean' then
      raise exception 'Invalid check-in' using errcode = '22023';
    end if;
    perform date_key::date;
    update public.habits
      set completions = case when (operation->>'completed')::boolean
        then jsonb_set(completions, array[date_key], 'true'::jsonb)
        else completions - date_key end
      where user_id = owner_id and id = habit_id;
    if not found then outcome := 'missing'; end if;
  elsif kind = 'create' then
    insert into public.habits
      (user_id, id, name, category, emoji, color, target_per_month, description, created_at)
    values (owner_id, habit->>'id', habit->>'name', habit->>'category', habit->>'emoji',
      habit->>'color', (habit->>'targetPerMonth')::integer, habit->>'description',
      (habit->>'createdAt')::timestamptz);
  elsif kind = 'edit' then
    update public.habits set name = habit->>'name', category = habit->>'category',
      emoji = habit->>'emoji', color = habit->>'color',
      target_per_month = (habit->>'targetPerMonth')::integer, description = habit->>'description'
      where user_id = owner_id and id = habit_id;
    if not found then outcome := 'missing'; end if;
  elsif kind = 'delete' then
    delete from public.habits where user_id = owner_id and id = habit_id;
  else
    raise exception 'Unknown habit operation' using errcode = '22023';
  end if;

  insert into public.habit_sync_receipts values (owner_id, operation_id, operation, outcome);
  return outcome;
end;
$$;

revoke all on function public.apply_habit_operation(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.apply_habit_operation(uuid, uuid, jsonb) to authenticated;

commit;
