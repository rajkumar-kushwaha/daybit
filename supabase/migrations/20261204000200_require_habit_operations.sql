-- Cutover only after validating the compatible client and cached-client recovery.
-- The RPC owns all mutations. Authenticated reads still use the existing RLS policies.
begin;

revoke insert, update, delete, truncate on public.habits from public, anon, authenticated;
revoke insert (id, user_id, name, category, emoji, color, target_per_month, description, created_at, completions),
  update (id, user_id, name, category, emoji, color, target_per_month, description, created_at, completions)
  on public.habits from public, anon, authenticated;

commit;
