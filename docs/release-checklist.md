# DAYBIT release checklist

## Scope and current gates

The local comparison starts at `main` commit `0dd459d` and includes Phases 1–9 (through `d4677f6`), release preparation, habit reordering, the Settings redesign, and the public-launch landing page on `development`. Record the exact candidate SHA when cutting the staging build. Confirm the actual production deployment SHA and database migration history before choosing the staging baseline. The local `main` branch does not prove which version is live.

**Design approval is confirmed for the public-launch landing page.** The staging and production gates below still require their own verification and approvals.

| Area | What changed |
|---|---|
| Sync and workspaces | Account-scoped IndexedDB queue, atomic dated check-ins, deduplicated retries, separate guest storage, explicit guest import and recovery. |
| Tracker and analytics | Local-date Today, eligibility-aware monthly analytics and streaks, weekly/yearly reviews, Focus mode, accessible reordering and exports. |
| PWA and UI | Versioned release precache, update consent, shortcuts, lazy chunks, responsive tracker, the public-launch landing page with interactive sample data, and section-based Settings with desktop sidebar and full-screen mobile navigation. |
| Privacy and founder access | Live-session ownership checks, typed deletion with a data generation check, private feedback, and a database-managed founder allowlist. |

### Release blockers

- **Closed-app reminders need a staging rehearsal.** Set up an isolated VAPID pair and the scheduled sender, then verify actual push delivery, permission prompts, and removal on supported devices. [Web Push staging runbook](../supabase/push-reminders.md)
- **Staging infrastructure is unverified.** Validate real Google OAuth, Auth session claims, Supabase Realtime, database grants and deletion cascades, and the production-like host’s routes, headers, and cache behavior.
- **Old-client cutover needs a rehearsed bridge.** Migration `00200` disables the original direct write path. The oldest browser’s shared local data has no trustworthy account ID or edit ordering. Test recovery and communicate the refresh path before cutover. An export preserves the old data, but it cannot automatically reconcile an ambiguous prior uncheck or overwrite.
- **A rollback target and restore rehearsal are required.** Save an artifact compatible with the post-cutover database, verify the exact Vercel promotion path available to the project, and demonstrate that a backup can be recovered in an isolated database.
- **Public policy and support details need owner sign-off.** Confirm operator identity, provider retention, and a monitored way for signed-out or deleted users to ask privacy questions. In-app feedback currently requires a live account. Confirm who reviews the private inbox and how often.

## Local verification completed

- All 31 regression tests, both TypeScript project checks, and the Vite production build passed for the final landing candidate. A seeded PostgreSQL fixture retained its habit ID and both checked and unchecked history through all five migrations. The fixture accepted a legacy direct update after `00100` and rejected it after `00200`.
- Local Chrome verified the final landing page in light and dark on desktop, tablet, and emulated mobile down to 320 px. Check-ins updated the sample preview, Calendar and Table shared that sample state, and exiting Focus returned keyboard focus to Today. Heatmap year and habit filters, arrow-key navigation, the mobile menu, FAQ, support disclosure, sign-in entry, final CTA, and reduced-motion behavior passed. Screenshots were captured in both themes using sample data.
- Local Chrome covered light and dark themes, desktop and mobile tracker views, 320 px layout, check-ins and lock controls, offline policy pages, account-isolated exports and feedback, deletion, and founder authorization and revocation. These integrations used synthetic data and embedded PostgreSQL.
- Local Chrome checked the landing CTA, FAQ, and interactive preview, plus mouse, touch, and keyboard reordering. Canceled drags left history and order intact, filtered reordering preserved hidden habits, and guest and signed-in order survived an offline reload. Settings checks covered both themes, mobile back navigation, keyboard focus, reduced motion, install and sign-in entry points, reminders, export, sync, feedback, and typed deletion. OAuth and installation entry points used local fixtures.
- During Phase 10, the worker built from local `main` upgraded to the then-current candidate, retained a legacy browser record, and opened Today, Month, Stats, and split chart code offline. A signed-in offline check-in survived both a Phase 8-to-candidate upgrade and a candidate-to-Phase 8 rollback, and reached the isolated database exactly once in each rehearsal. Repeat the rehearsal with the final staging artifact.
- Real Google, Supabase Realtime, provider restore and promotion, and native installed-device checks remain staging gates.

## Database dependency order

Verify the live baseline first. `supabase/schema.sql` is for bootstrapping an empty project and includes primary-key and policy changes. Use read-only inspection on an existing project. Check `public.habits`, its `(user_id, id)` key, cascade foreign key, completion JSON, owner grants and policies, Realtime publication, and the Auth session table and JWT claims. Resolve unexpected drift with a reviewed, separately tested change.

| Step | Migration | Compatibility and timing |
|---|---|---|
| 1 | `20261204000100_habit_sync.sql` | Adds operation RPC, initialization markers, and receipts. Direct legacy writes remain available during the bridge. |
| 2 | `20261204000200_require_habit_operations.sql` | Revokes direct habit mutations. Requires the bridge acceptance gate. The original `main` client loses cloud writes at this step. |
| 3 | `20261204000300_explicit_guest_import.sql` | Adds explicit guest import. Uses the Phase 1 account lock and receipt store. |
| 4 | `20261204000400_workspace_privacy.sql` | Wraps writes with live-session and data-generation checks, adds workspace snapshot, feedback and deletion RPCs. The candidate needs these RPCs. Clients that omit the generation cannot resume writes for an account after a data reset. |
| 5 | `20261204000500_founder_dashboard.sql` | Uses Phase 8 session validation and feedback storage. Starts signed-in online activity collection and adds a private, empty founder allowlist. |
| 6 | `20261207000100_push_reminders.sql` | Adds private, account- and session-scoped push schedules and service-role-only dispatch RPCs. Enable frontend opt-in only after the matching sender is scheduled and verified. |

Review the target and migration ledger before each batch. The Supabase CLI bulk push applies pending migrations, so stage the intended batch in a migration workspace that contains its verified history and only the approved pending files. Compare the dry run with the approved batch and reconcile any manually applied records before continuing. [Supabase CLI migration reference](https://supabase.com/docs/reference/cli/supabase-db-push)

## Staging rehearsal

1. Create a separate Supabase project and preview origin. Configure both public Vite environment variables explicitly for staging. Confirm the built frontend uses the staging project before opening it. Keep privileged keys out of the browser. Set Google OAuth redirects for the tracker and `/founder`. Record the baseline and candidate SHAs, project references, and migration versions without recording credentials.
2. Seed synthetic accounts for two regular users and one founder. Include an older habit history with both checked and unchecked dates, an intentionally empty account, guest data, and an older browser profile with unsynced work. Export and compare seeded records before migration. Rehearse restoring a backup into an isolated project and verify access to the restored records.
3. Apply `00100` alone. Rehearse a bridge build with the Phase 1 operation RPC client (for example, the client at `d2cc0b6`). Start from the oldest installed client. Verify the update and recovery path, compare habit IDs and all seeded completion dates, and test lost responses, concurrent check-ins, and offline replay. During this window, old full-row writes can still overwrite newer edits. End it only after the recovery path and support instructions are ready.
4. After the bridge gate, apply `00200`, `00300`, `00400`, `00500`, and the Web Push migration in order. Verify current accounts retain the exact seeded history and an empty account stays empty. Confirm a legacy direct write is rejected while the compatible client can sync. Test a real Auth JWT whose session has ended. Use a separate staging-only account to rehearse account erasure and verify expected cascades.
5. Serve the release candidate on the staging origin. Verify `/`, `/privacy`, `/terms`, `/founder`, `/sw.js`, the manifest, and versioned assets. Check OAuth and founder redirects on that origin, and make sure Realtime uses the expected publication and policies. Filtered delete delivery depends on Realtime configuration. Confirm that reconnect or refocus reconciles deletion even when a live notification is missed. [Supabase Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes)
6. Test the following on desktop Chrome, Android Chrome and iOS Safari, including installed apps where available. Treat host and native-device checks as staging evidence required for release.

   | Scenario | Expected evidence |
   |---|---|
   | Guest and signed-in flows | Optional onboarding, intentional empty lists, sign-in/out, explicit legacy recovery and guest copy, account-isolated CSV/JSON exports. |
   | Public landing | Header actions, hero and closing CTAs, policy links, and support disclosure work on the staging host. Verify both themes, keyboard navigation, reduced motion, and narrow mobile layouts. Check the Today, Calendar, Table, and Focus preview, yearly heatmap filters, and weekly and monthly sample statistics. |
   | Settings | Desktop sidebar and mobile section links reveal the expected controls. Check keyboard and back navigation, focus return, both themes, reduced motion, and typed deletion. Verify install and device notification permissions in the target browsers. |
   | Tracker usability | Today stays on the current local date. Month/table, filters, lock, Focus, and stats work in both themes. Mouse and touch drops persist, canceled drags preserve the original order, and keyboard reordering preserves focus. Mobile uses internal scrolling without clipping lock controls. |
   | Offline and upgrade | First offline launch after install, offline shortcuts, A-to-B update with an offline check-in, preservation after reload, and exactly one accepted sync after reconnection. Verify the oldest supported cached worker independently. |
   | Privacy and authorization | Account A cannot read, mutate, delete, or export account B’s workspace. Account reset fences stale queued writes. Account erasure removes rows and sessions. Ordinary users and revoked founders are denied for both founder RPCs. |
   | Founder and feedback | Authorize only the verified staging founder. Check aggregates against seeded rows, small-number suppression, private feedback filtering, and that no workspace names, history, or submitter identifiers enter dashboard responses. |

7. Capture results, failures, screenshots from synthetic profiles, migration ledger, and rollback rehearsal evidence. Obtain release approval only after the blockers above are resolved.

## Production checklist

These steps require separate production authorization.

1. Record the live client artifact and migration ledger. Verify the intended project, domain, public environment values, and provider settings. Confirm a known-good compatible client artifact from the rollback matrix below. Pause automated promotion for the cutover if it could publish out of order.
2. Take an approved database backup or restore point and verify the staged restore procedure. Use an approved maintenance window and a synthetic production smoke account where appropriate. Keep the support and incident contacts available.
3. Apply only the compatible additive `00100` step if pending. Make the rehearsed bridge available and validate it on the production domain. Notify users about refreshing old installed copies and preserving legacy history. Wait for the acceptance gate established in staging.
4. Capture a new restore point just before the write cutover to include changes made during the bridge. Apply the remaining pending migrations in the tested order. Keep the incompatible-client interval short. Verify the ledger, new RPCs, normal writes, and environment before promoting the candidate. Provision founder access only for a verified Auth UUID using the [founder runbook](../supabase/founder-dashboard.md). Confirm the policy and support information shown on the production domain.
5. Promote the verified artifact for the production environment and verify the service-worker and asset versions on that domain. Check sign-in, account isolation, new installs, old-worker update, offline replay, feedback, and founder access using authorized test accounts. Observe sync failures, permission errors, and update/install errors during the agreed monitoring window. Pause rollout if writes or isolation fail.

## Rollback plan

| Trigger | Response |
|---|---|
| Patch failure before `00200` | Pause the release. The older client still has its legacy write path. Restore the prior compatible frontend only after confirming the live schema and that the old worker can refresh safely. Keep the additive migration and receipts. |
| Frontend-only failure after `00200` | Use a known-good build tested against the migrated schema. Never return to the `main` direct-write client. After `00400`, the rollback client must support the workspace snapshot, live Auth sessions, and account generations. |
| Founder-only frontend failure after `00500` | Phase 8 at `bc8cd3a` is the candidate fallback. Verify a production-configured artifact of that revision in staging first. It uses generation-aware sync and leaves founder tables intact. Revoke the founder allowlist entry immediately if access is suspect. |
| Migration, isolation, or history failure | Halt rollout and contain affected access or writes. Keep a snapshot of the affected state. Prefer a reviewed forward database correction. Rehearse any restore in isolation, determine how to reconcile writes since the backup, and obtain separate approval for restoring production. |

A Vercel rollback switches the frontend artifact and retains that artifact’s environment configuration. It does not undo Supabase migrations. Validate the rollback build’s backend configuration, browser worker update, and pending queue replay before reopening normal use. Avoid clearing browser site data as routine recovery because it can erase pending check-ins. [Vercel Instant Rollback](https://vercel.com/docs/instant-rollback)
