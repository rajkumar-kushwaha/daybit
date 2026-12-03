# Phase 1 habit sync

Run `npm test` with Node 22.6 or newer. The tests use synthetic habits, an in-memory IndexedDB implementation, and an embedded PostgreSQL instance. They make no requests to Supabase. Run `npm run build` to type-check and build the app.

## Migration order

1. Verify the target database matches `schema.sql`, including the `(user_id, id)` primary key and owner-only read policy. Take a backup and compare habit IDs and completion maps before and after the migration rehearsal.
2. Apply `20261204000100_habit_sync.sql` in an isolated environment. It creates the write function, import markers, and retry receipts. Existing habit rows stay in place. Keep receipts until a supported offline replay window and an expiration policy are defined.
3. Rehearse the client upgrade while direct writes are still allowed. Confirm an older installed client can refresh to the new version. The new client retains old browser data and offers a recovery download. An older client can still overwrite check-ins during this compatibility period.
4. Once the client upgrade and recovery path are verified, rehearse `20261204000200_require_habit_operations.sql`. It removes direct writes for authenticated and anonymous clients. Verify old clients are blocked, owner-only reads still work, and the updated client can add, edit, delete, and check in.
5. Use a client that supports the new write function if you need to roll back after cutover. Keep the database function and receipts available so queued operations remain recoverable.

The browser holds signed-in changes by account and retries when the app is open and the account can be authenticated. If two devices disagree on one date, the last new operation applied by PostgreSQL wins. An already acknowledged operation can be delivered again without changing the result.

A newly created cloud account can seed from a known guest workspace. Existing accounts with no habits remain empty. Older browser storage had no account marker, so those records are kept locally and can be downloaded for recovery. Restore ambiguous records only after confirming that they belong to the intended account.

Before a production decision, rehearse real OAuth and Realtime in a separate staging project, including an installed PWA upgrade from the current release. The embedded database tests exercise the SQL and permissions, but they do not run the full Supabase service stack.
