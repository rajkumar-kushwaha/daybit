# Habit sync and data recovery

Use the [release checklist](../docs/release-checklist.md) for the ordered staging, production, and rollback procedure.

Run `npm test` with Node 22.6 or newer. The tests use synthetic habits, an in-memory IndexedDB implementation, and an embedded PostgreSQL instance. They make no requests to Supabase. Run `npm run build` to type-check and build the app.

## Migration order

1. Verify the target database matches `schema.sql`, including the `(user_id, id)` primary key and owner-only read policy. Take a backup and compare habit IDs and completion maps before and after the migration rehearsal.
2. Apply `20261204000100_habit_sync.sql` in an isolated environment. It creates the write function, import markers, and retry receipts. Existing habit rows stay in place. Keep receipts until a supported offline replay window and an expiration policy are defined.
3. Rehearse the client upgrade while direct writes are still allowed. Confirm an older installed client can refresh to the new version. The new client retains old browser data and offers a recovery download. An older client can still overwrite check-ins during this compatibility period.
4. Once the client upgrade and recovery path are verified, rehearse `20261204000200_require_habit_operations.sql`. It removes direct writes for authenticated and anonymous clients. Verify old clients are blocked, owner-only reads still work, and the updated client can add, edit, delete, and check in.
5. Use a client that supports the new write function if you need to roll back after cutover. Keep the database function and receipts available so queued operations remain recoverable.

The browser holds signed-in changes by account and retries when the app is open and the account can be authenticated. If two devices disagree on one date, the last new operation applied by PostgreSQL wins. An already acknowledged operation can be delivered again without changing the result.

## Phase 2 guest and account handling

Apply `20261204000300_explicit_guest_import.sql` in staging after the Phase 1 migrations and before releasing the Phase 2 client. The migration adds a copy function and leaves existing habit rows intact. Rehearse copying into both an empty account and an account that already has habits.

The Phase 2 client starts new accounts empty and asks before copying guest data. The explicit copy preserves guest check-ins and adds separate account habits without overwriting existing rows. If Phase 1 already copied an identical habit, the import skips it. The guest workspace stays available after sign-out, and the browser offers one copy per account. Older browser storage has no account marker. Download it for recovery or confirm ownership before copying it. Previously queued Phase 1 operations can still finish normally.

Sign-out applies to this browser. Pending changes stay in the original account’s local queue and resume after signing into that account again. If an offline sign-out cannot clear an expired session, reconnect and retry.

Before a production decision, rehearse real OAuth and Realtime in a separate staging project, including an installed PWA upgrade from the current release. The embedded database tests exercise the SQL and permissions, but they do not run the full Supabase service stack.

## Phase 8 privacy and security

Apply `20261204000400_workspace_privacy.sql` after the preceding migrations in a separate staging project, before serving the Phase 8 client. Rehearse Google login with real staging sessions so the access token’s session ID matches a live Auth session. Verify the RPC owner can access `auth.sessions` and delete an `auth.users` row in staging. This application does not upload Supabase Storage objects. Check that assumption before enabling self-service account deletion in any installation with additional features.

The old public write endpoints now check the account’s live session and habit-data generation before calling private write functions. After a data reset they reject older generations, including clients that send no generation. Test current and cached clients after resetting a seeded staging account. Rehearse deletion with two accounts and a pending offline check-in. Preserve independent guest storage until the guest explicitly clears it. Confirm exported files and recovery downloads before rehearsing any deletion.

Feedback is stored privately for maintainers. In the restricted project SQL Editor, authorized maintainers can review submissions with:

```sql
select id, kind, message, created_at
from public.daybit_feedback
order by created_at desc;
```

No feedback is posted to a public issue tracker. There is no automatic inbox notification. The operator should review actual provider retention, service configuration, and the Privacy Policy and Terms before release.
