-- Apply after the workspace privacy migration. Provision founders separately.
begin;

create table daybit_private.founder_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table daybit_private.analytics_window (
  singleton boolean primary key default true check (singleton),
  started_at timestamptz not null default now(),
  pruned_through date
);
insert into daybit_private.analytics_window default values;

create table daybit_private.daily_activity (
  activity_date date not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  features smallint not null default 0 check (features between 0 and 15),
  primary key (activity_date, user_id)
);
create index daybit_daily_activity_user_date on daybit_private.daily_activity (user_id, activity_date);

alter table daybit_private.founder_admins enable row level security;
alter table daybit_private.analytics_window enable row level security;
alter table daybit_private.daily_activity enable row level security;
revoke all on daybit_private.founder_admins, daybit_private.analytics_window, daybit_private.daily_activity
  from public, anon, authenticated;

create function daybit_private.require_founder() returns void
language plpgsql stable security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
begin
  if not daybit_private.live_account(owner_id) or not exists (
    select 1 from daybit_private.founder_admins where user_id = owner_id
  ) then
    raise exception 'Founder access is required' using errcode = '42501';
  end if;
end;
$$;
revoke all on function daybit_private.require_founder() from public, anon, authenticated;

create function public.record_daybit_activity(account_id uuid, feature text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := account_id;
  today date := (now() at time zone 'UTC')::date;
  feature_bit smallint := case feature
    when 'tracker' then 0 when 'weekly_review' then 1 when 'yearly_heatmap' then 2
    when 'focus_mode' then 4 when 'data_export' then 8 else null end;
begin
  perform daybit_private.require_account(owner_id);
  if feature_bit is null then
    raise exception 'Unrecognized Daybit activity' using errcode = '22023';
  end if;

  update daybit_private.analytics_window set pruned_through = today
    where singleton and (pruned_through is null or pruned_through < today);
  if found then
    delete from daybit_private.daily_activity where activity_date < today - 89;
  end if;

  insert into daybit_private.daily_activity as existing (activity_date, user_id, features)
    values (today, owner_id, feature_bit)
  on conflict (activity_date, user_id) do update set features = existing.features | excluded.features
    where (existing.features & excluded.features) <> excluded.features;
end;
$$;

create function public.read_founder_metrics() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  today date := (now() at time zone 'UTC')::date;
  started timestamptz;
begin
  perform daybit_private.require_founder();
  select started_at into started from daybit_private.analytics_window where singleton;

  return (
    with activity as (
      select * from daybit_private.daily_activity where activity_date between today - 89 and today
    ), date_counts as (
      select (created_at at time zone 'UTC')::date as day, count(*) as registrations
      from auth.users where created_at >= ((today - 29)::timestamp at time zone 'UTC')
      group by 1
    ), registration_series as (
      select today - offset_day as day, coalesce(date_counts.registrations, 0) as count
      from generate_series(0, 29) as days(offset_day)
      left join date_counts on date_counts.day = today - offset_day
    ), cohort as (
      select id, (created_at at time zone 'UTC')::date as registered
      from auth.users
      where created_at >= greatest(started, (today - 89)::timestamp at time zone 'UTC')
        and created_at < (today + 1)::timestamp at time zone 'UTC'
    ), retention as (
      select periods.days,
        count(cohort.id) as eligible,
        count(activity.user_id) as returned
      from (values (7), (30)) as periods(days)
      left join cohort on cohort.registered + periods.days < today
      left join activity on activity.user_id = cohort.id and activity.activity_date = cohort.registered + periods.days
      group by periods.days
    ), habit_owners as (
      select count(distinct user_id) as accounts from public.habits
    ), habit_usage as (
      select accounts,
        case when accounts = 0 then 0 when accounts >= 5 then (select count(*) from public.habits) end as habits,
        case when accounts = 0 then 0 when accounts >= 5 then (
          select count(*) from public.habits h
          cross join lateral jsonb_each(case when jsonb_typeof(h.completions) = 'object' then h.completions else '{}'::jsonb end) c
          where c.value = 'true'::jsonb
        ) end as checkins
      from habit_owners
    ), feature_counts as (
      select flags.feature, count(distinct activity.user_id) as accounts
      from (values ('weekly_review', 1), ('yearly_heatmap', 2), ('focus_mode', 4), ('data_export', 8)) flags(feature, bit)
      left join activity on activity.activity_date >= today - 29 and (activity.features & flags.bit) <> 0
      group by flags.feature
    )
    select jsonb_build_object(
      'asOf', today,
      'startedOn', (started at time zone 'UTC')::date,
      'registered', (select count(*) from auth.users),
      'active', (select jsonb_build_object(
        'daily', count(distinct user_id) filter (where activity_date = today),
        'weekly', count(distinct user_id) filter (where activity_date >= today - 6),
        'monthly', count(distinct user_id)
      ) from activity where activity_date >= today - 29),
      'registrations', (select jsonb_agg(jsonb_build_object('date', day, 'count', count) order by day) from registration_series),
      'retention', (select jsonb_agg(jsonb_build_object(
        'days', days, 'eligible', eligible,
        'returned', case when eligible >= 5 then returned end
      ) order by days) from retention),
      'habits', (select jsonb_build_object('accounts', accounts, 'total', habits, 'checkIns', checkins) from habit_usage),
      'features', (select jsonb_object_agg(feature, case when accounts = 0 or accounts >= 5 then accounts end) from feature_counts)
    )
  );
end;
$$;

create function public.read_founder_feedback(page_offset integer, feedback_kind text) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform daybit_private.require_founder();
  if page_offset is null or page_offset < 0 or feedback_kind is null or feedback_kind not in ('all', 'bug', 'feature') then
    raise exception 'Invalid feedback filter' using errcode = '22023';
  end if;
  return (
    with page as (
      select id, kind, message, created_at from public.daybit_feedback
      where feedback_kind = 'all' or kind = feedback_kind
      order by created_at desc, id desc offset page_offset limit 21
    ), visible as (
      select * from page order by created_at desc, id desc limit 20
    )
    select jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'kind', kind, 'message', message, 'createdAt', created_at
    ) order by created_at desc, id desc) from visible), '[]'::jsonb), 'hasMore', (select count(*) > 20 from page))
  );
end;
$$;

revoke all on function public.record_daybit_activity(uuid, text), public.read_founder_metrics(),
  public.read_founder_feedback(integer, text) from public, anon, authenticated;
grant execute on function public.record_daybit_activity(uuid, text), public.read_founder_metrics(),
  public.read_founder_feedback(integer, text) to authenticated;

commit;
