-- Apply after workspace privacy and founder analytics.
begin;

create table daybit_private.push_reminders (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references auth.sessions(id) on delete cascade,
  subscription jsonb not null,
  reminder_time time not null,
  time_zone text not null,
  next_at timestamptz not null,
  last_claimed_day date,
  revision uuid not null default gen_random_uuid()
);
alter table daybit_private.push_reminders enable row level security;
revoke all on daybit_private.push_reminders from public, anon, authenticated;
create index push_reminders_due on daybit_private.push_reminders (next_at);
create index push_reminders_user on daybit_private.push_reminders (user_id);
create index push_reminders_session on daybit_private.push_reminders (session_id);

-- For a DST gap PostgreSQL shifts the time forward by the gap. In a repeated
-- hour it uses the later (standard-time) occurrence.
create function daybit_private.next_push_reminder(
  after_at timestamptz, reminder_time time, time_zone text, last_day date
) returns timestamptz language sql stable set search_path = '' as $$
  with local_day as (select (after_at at time zone time_zone)::date as day)
  select case when day is distinct from last_day and (day + reminder_time) at time zone time_zone > after_at
    then (day + reminder_time) at time zone time_zone
    else (day + 1 + reminder_time) at time zone time_zone end
  from local_day;
$$;
revoke all on function daybit_private.next_push_reminder(timestamptz, time, text, date) from public, anon, authenticated;

create function public.save_push_reminder(p_account_id uuid, p_subscription jsonb, p_time text, p_zone text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := p_account_id;
  owner_session uuid;
  push_endpoint text := p_subscription->>'endpoint';
begin
  perform daybit_private.require_account(owner_id);
  owner_session := (auth.jwt()->>'session_id')::uuid;
  if length(coalesce(push_endpoint, '')) > 1508
    or coalesce(push_endpoint, '') !~ '^https://(fcm[.]googleapis[.]com|updates[.]push[.]services[.]mozilla[.]com|[a-z0-9-]+[.]push[.]apple[.]com|[a-z0-9-]+[.]notify[.]windows[.]com)/[^[:space:]#]+$'
    or coalesce(p_subscription #>> '{keys,p256dh}', '') !~ '^B[A-Za-z0-9_-]{86}$'
    or coalesce(p_subscription #>> '{keys,auth}', '') !~ '^[A-Za-z0-9_-]{22}$'
    or coalesce(p_time, '') !~ '^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]$'
    or p_zone is null or length(p_zone) > 80
    or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_zone)
  then
    raise exception 'Invalid push reminder settings' using errcode = '22023';
  end if;

  insert into daybit_private.push_reminders as existing
    (endpoint, user_id, session_id, subscription, reminder_time, time_zone, next_at)
  values (push_endpoint, owner_id, owner_session,
    jsonb_build_object('endpoint', push_endpoint, 'keys', jsonb_build_object(
      'p256dh', p_subscription #>> '{keys,p256dh}', 'auth', p_subscription #>> '{keys,auth}')),
    p_time::time, p_zone, daybit_private.next_push_reminder(now(), p_time::time, p_zone, null))
  on conflict (endpoint) do update
    set session_id = excluded.session_id, subscription = excluded.subscription,
        reminder_time = excluded.reminder_time, time_zone = excluded.time_zone,
        next_at = daybit_private.next_push_reminder(now(), excluded.reminder_time, excluded.time_zone, existing.last_claimed_day),
        revision = gen_random_uuid()
    where existing.user_id = owner_id;
  if not found then
    raise exception 'Push subscription is already registered' using errcode = '42501';
  end if;
end;
$$;

create function public.read_push_reminder(p_account_id uuid, p_endpoint text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform daybit_private.require_account(p_account_id);
  return (select jsonb_build_object('time', left(reminder_time::text, 5), 'zone', time_zone)
    from daybit_private.push_reminders where endpoint = p_endpoint and user_id = p_account_id);
end;
$$;

create function public.remove_push_reminder(p_account_id uuid, p_endpoint text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform daybit_private.require_account(p_account_id);
  delete from daybit_private.push_reminders where endpoint = p_endpoint and user_id = p_account_id;
  return found;
end;
$$;

-- Claim before sending to prevent duplicate sends from overlapping workers.
-- Skip stale occurrences after an outage instead of sending hours late.
create function public.claim_push_reminders()
returns table (subscription jsonb, revision uuid) language sql security definer set search_path = '' as $$
  with due as (
    select r.endpoint, r.next_at,
      (r.next_at at time zone r.time_zone)::date as local_day
    from daybit_private.push_reminders r join auth.sessions s on s.id = r.session_id
    where r.next_at <= now() and (s.not_after is null or s.not_after > now())
    order by r.next_at
    limit 100
    for update of r skip locked
  ), advanced as (
    update daybit_private.push_reminders r
      set next_at = daybit_private.next_push_reminder(now(), r.reminder_time, r.time_zone, due.local_day),
          last_claimed_day = due.local_day
    from due where r.endpoint = due.endpoint
    returning r.subscription, r.revision, due.next_at
  )
  select subscription, revision from advanced where next_at > now() - interval '10 minutes';
$$;

create function public.push_reminder_is_current(p_endpoint text, p_revision uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from daybit_private.push_reminders r join auth.sessions s on s.id = r.session_id
    where r.endpoint = p_endpoint and r.revision = p_revision and (s.not_after is null or s.not_after > now())
  );
$$;

create function public.prune_push_reminder(p_endpoint text, p_revision uuid)
returns void language sql security definer set search_path = '' as $$
  delete from daybit_private.push_reminders where endpoint = p_endpoint and revision = p_revision;
$$;

revoke all on function public.save_push_reminder(uuid, jsonb, text, text), public.read_push_reminder(uuid, text),
  public.remove_push_reminder(uuid, text), public.claim_push_reminders(),
  public.push_reminder_is_current(text, uuid), public.prune_push_reminder(text, uuid) from public, anon, authenticated;
grant execute on function public.save_push_reminder(uuid, jsonb, text, text), public.read_push_reminder(uuid, text),
  public.remove_push_reminder(uuid, text) to authenticated;
grant execute on function public.claim_push_reminders(), public.push_reminder_is_current(text, uuid),
  public.prune_push_reminder(text, uuid) to service_role;

commit;
