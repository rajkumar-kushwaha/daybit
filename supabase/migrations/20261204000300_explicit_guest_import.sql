-- Additive Phase 2 migration. Run after the Phase 1 sync migrations.
begin;

create function public.import_guest_habits(account_id uuid, operation_id uuid, operation jsonb)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  receipt public.habit_sync_receipts%rowtype;
begin
  if owner_id is null or owner_id is distinct from account_id then
    raise exception 'Wrong habit account' using errcode = '42501';
  end if;
  if operation_id is null or operation->>'kind' is distinct from 'importGuest'
    or jsonb_typeof(operation->'habits') is distinct from 'array' then
    raise exception 'Invalid guest import' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 0));
  select r.* into receipt from public.habit_sync_receipts r
    where r.user_id = owner_id and r.operation_id = import_guest_habits.operation_id;
  if found then
    if receipt.request is distinct from operation then
      raise exception 'Habit operation ID already used' using errcode = '22023';
    end if;
    return receipt.outcome;
  end if;

  insert into public.habits
    (user_id, id, name, category, emoji, color, target_per_month, description, created_at, completions)
  select owner_id, 'guest_' || md5(h.id) || '_' || operation_id::text || '_' || entry.position, h.name, h.category,
    h.emoji, h.color, h."targetPerMonth", h.description, h."createdAt", coalesce(h.completions, '{}'::jsonb)
  from jsonb_array_elements(operation->'habits') with ordinality as entry(value, position)
  cross join lateral jsonb_to_record(entry.value) as h(
    id text, name text, category text, emoji text, color text, "targetPerMonth" integer,
    description text, "createdAt" timestamptz, completions jsonb
  )
  where not exists (
    -- Phase 1 may already have seeded an identical habit under its original ID.
    select 1 from public.habits existing
    where existing.user_id = owner_id
      and (existing.id = h.id or starts_with(existing.id, 'guest_' || md5(h.id) || '_'))
      and row(existing.name, existing.category, existing.emoji, existing.color, existing.target_per_month,
        existing.description, existing.created_at, existing.completions)
        is not distinct from row(h.name, h.category, h.emoji, h.color, h."targetPerMonth",
          h.description, h."createdAt", coalesce(h.completions, '{}'::jsonb))
  );

  insert into public.habit_sync_receipts values (owner_id, operation_id, operation, 'applied');
  return 'applied';
end;
$$;

revoke all on function public.import_guest_habits(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.import_guest_habits(uuid, uuid, jsonb) to authenticated;

commit;
