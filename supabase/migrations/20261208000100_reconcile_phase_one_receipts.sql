-- Keep acknowledged pre-workspace requests compatible with the workspace
-- wrapper, which validates the generation and strips it before replay.
begin;

update public.habit_sync_receipts
set request = request - 'epoch'
where request->'epoch' = '0'::jsonb
  and request->>'kind' in ('initialize', 'create', 'edit', 'checkin', 'delete', 'importGuest');

-- Explicitly provision the owner-scoped read path on fresh Supabase projects.
-- The workspace RPC alone does not grant Realtime access to public.habits.
grant select on public.habits to authenticated;

commit;
