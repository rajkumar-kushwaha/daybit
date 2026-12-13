# DAYBIT release checklist

## Scope and current gates

The local comparison starts at `main` commit `0dd459d` and includes Phases 1–9 (through `d4677f6`), release preparation, habit reordering, the Settings redesign, and the public-launch landing page on `development`. This release stages the latest development build directly. The old production accounts are the owner's test accounts, and the legacy-client rehearsal is outside release acceptance. Leave the existing production database, accounts, and habit data intact. Use only reviewed, forward migrations for the approved release.

**Design approval is confirmed for the public-launch landing page.** The staging and production gates below still require their own verification and approvals.

| Area | What changed |
|---|---|
| Sync and workspaces | Account-scoped IndexedDB queue, atomic dated check-ins, deduplicated retries, separate guest storage, explicit guest import and recovery. |
| Tracker and analytics | Local-date Today, eligibility-aware monthly analytics and streaks, weekly/yearly reviews, Focus mode, accessible reordering and exports. |
| PWA and UI | Versioned release precache, update consent, shortcuts, lazy chunks, responsive tracker, the public-launch landing page with interactive sample data, and section-based Settings with desktop sidebar and full-screen mobile navigation. |
| Privacy and founder access | Live-session ownership checks, typed deletion with a data generation check, private feedback, and a database-managed founder allowlist. |

### Release blockers

**No-go for public launch.** Complete the open checks below and obtain the owner's explicit approval before merging, making any production changes, or deploying.

- **Production approval and verification are open.** The release and rollback revisions are pinned below. After approval, verify the live deployment and migration baseline, take and verify a fresh production backup before deployment, and confirm real closed-app delivery through the production scheduler on macOS Chrome and Android before public promotion.

### Owner confirmation for privacy and support

1. **Operator name approved.** Rajkumar Kushwaha approved publishing his name as DAYBIT’s operator in the Privacy Policy. The policy on `development` includes his name and the approved email contact. The mailing address is omitted at his request.
2. **Public contact passed.** Local rendering verified that the Privacy Policy, landing page FAQ and footer, and Settings → Help & Feedback use `mailto:kusxraj@gmail.com` without sign-in. The owner confirmed receipt of the test email and will monitor this inbox and handle DAYBIT support and privacy requests. The in-app feedback form still requires sign-in.
3. **Provider retention wording approved.** The owner approved the Privacy Policy wording that hosting and database services may retain operational logs or backup copies under their own settings. Exact production retention periods remain unverified. Confirm production backup or point-in-time recovery capability separately before deployment.
4. **In-app feedback ownership approved.** Rajkumar Kushwaha will review the private `/founder` feedback inbox once a week and handle replies. The inbox requires a live allowlisted founder account.

### Approved deferrals

- **Physical iPhone and iPad Web Push testing is deferred until after launch.** Closed-app delivery on physical Apple mobile devices remains unverified. The owner chose to retain the existing Reminders UI, enrollment, and delivery behavior on all platforms. The launch FAQ distinguishes the staging verification on macOS Chrome and Android from the Home Screen requirements and unverified delivery on iPhone and iPad.
- **Hosted database backup restore rehearsal is deferred and unverified for this release.** On December 8, 2026, the staging connection returned `28P01`. On December 13, the Session pooler returned `XX000` during authentication and the direct connection timed out. No SQL ran. The staging password reset and separate restore-project setup are paused. The hosted web rollback and isolated PostgreSQL restore rehearsals passed. The fresh production backup and rollback plan remain required.

## Pinned release and rollback builds

Build from these exact revisions and their committed lockfiles. Local verification used Node `24.18.1`, npm `11.16.0`, and synthetic configuration. The release snapshot matched all 134 files and executable modes in the pinned revision. The production-configured builds will have their own worker versions and checksums.

| Build | Git revision | Local verification worker | Files checked in precache |
|---|---|---|---:|
| Release candidate | `d77a4ab854d7e3ee8f7ac654e37244c3c5c16446` | `45cfc2eed004a0e6f38f2662` | 35 |
| Phase 8 recovery build | `bc8cd3a373ef5946064d3a86425374b80b7773e8` | `d06f9d387e31ecd882100569` | 33 |

- Local candidate build manifest SHA-256 `deb2b47b65d24eed24e5f1c082bc1e426fd6592480cc1e1910c92e786fc7e000`.
- Local rollback build manifest SHA-256 `3f16260465a4a67f01ee4596306e07f3bd381074e21126fda7e23a8849834ad9`.
- Phase 8 passed the hosted web rollback and offline queue replay rehearsal. It supports the migrated workspace and restores habit tracking as a recovery measure. It predates Web Push.

## Local verification completed

- The pinned release passed all 37 regression tests, TypeScript checks, and the local production build. Both legal pages handled missing and invalid effective-date configuration and displayed a valid configured date. The pinned recovery build also built locally and its generated worker passed precache verification.
- After the December 13, 2026 launch FAQ update, all 37 regression tests, TypeScript checks, and the rendered FAQ check passed. With synthetic configuration, the candidate worker (`3c80c9249d42d49d562cf12a`) verified all 35 precache hashes. A local build of Phase 8 at `bc8cd3a` verified all 33 precache hashes (`d06f9d387e31ecd882100569`). These local builds establish artifact integrity. The production-configured builds and production delivery checks remain pending approval.
- On December 13, 2026, the current `development` checkout passed all 37 regression tests, TypeScript checks, and the production-mode build. The local build used synthetic configuration and verified all 35 generated service worker precache hashes and the tested push notification options. This did not exercise live delivery or change the staging build or sender configuration.
- On December 8, 2026, the development checkout passed 37 regression tests, TypeScript checks, and the production build. The complete migration batch and its before-and-after checks passed on isolated PostgreSQL. The local staging preview served the current landing build and service worker.
- All 31 regression tests, both TypeScript project checks, and the Vite production build passed for the final landing candidate. A seeded PostgreSQL fixture retained its habit ID and both checked and unchecked history through all five migrations. The fixture accepted a legacy direct update after `00100` and rejected it after `00200`.
- Local Chrome verified the final landing page in light and dark on desktop, tablet, and emulated mobile down to 320 px. Check-ins updated the sample preview, Calendar and Table shared that sample state, and exiting Focus returned keyboard focus to Today. Heatmap year and habit filters, arrow-key navigation, the mobile menu, FAQ, support disclosure, sign-in entry, final CTA, and reduced-motion behavior passed. Screenshots were captured in both themes using sample data.
- Local Chrome covered light and dark themes, desktop and mobile tracker views, 320 px layout, check-ins and lock controls, offline policy pages, account-isolated exports and feedback, deletion, and founder authorization and revocation. These integrations used synthetic data and embedded PostgreSQL.
- Local Chrome checked the landing CTA, FAQ, and interactive preview, plus mouse, touch, and keyboard reordering. Canceled drags left history and order intact, filtered reordering preserved hidden habits, and guest and signed-in order survived an offline reload. Settings checks covered both themes, mobile back navigation, keyboard focus, reduced motion, install and sign-in entry points, reminders, export, sync, feedback, and typed deletion. OAuth and installation entry points used local fixtures.
- During Phase 10, the worker built from local `main` upgraded to the then-current candidate, retained a legacy browser record, and opened Today, Month, Stats, and split chart code offline. A signed-in offline check-in survived both a Phase 8-to-candidate upgrade and a candidate-to-Phase 8 rollback, and reached the isolated database exactly once in each rehearsal. Repeat the rehearsal with the final staging artifact.
- The staging acceptance section records the hosted Google handoff and Realtime results. The final release checks remain open.

## Database dependency order

Verify the live baseline first. `supabase/schema.sql` is for bootstrapping an empty project and includes primary-key and policy changes. Use read-only inspection on an existing project. Check `public.habits`, its `(user_id, id)` key, cascade foreign key, completion JSON, owner grants and policies, Realtime publication, and the Auth session table and JWT claims. Resolve unexpected drift with a reviewed, separately tested change.

| Step | Migration | Compatibility and timing |
|---|---|---|
| 1 | `20261204000100_habit_sync.sql` | Adds operation RPC, initialization markers, and receipts. Already applied manually to the staging project. Verify its database objects and implementation. |
| 2 | `20261204000200_require_habit_operations.sql` | Revokes direct habit mutations. The original `main` client loses cloud writes at this step. The owner waived bridge and legacy upgrade rehearsal for this release. Apply with the subsequent migrations before using the latest app. |
| 3 | `20261204000300_explicit_guest_import.sql` | Adds explicit guest import. Uses the Phase 1 account lock and receipt store. |
| 4 | `20261204000400_workspace_privacy.sql` | Wraps writes with live-session and data-generation checks, adds workspace snapshot, feedback and deletion RPCs. The candidate needs these RPCs. Clients that omit the generation cannot resume writes for an account after a data reset. |
| 5 | `20261204000500_founder_dashboard.sql` | Uses Phase 8 session validation and feedback storage. Starts signed-in online activity collection and adds a private, empty founder allowlist. |
| 6 | `20261207000100_push_reminders.sql` | Adds private, account- and session-scoped push schedules and service-role-only dispatch RPCs. Enable frontend opt-in only after the matching sender is scheduled and verified. |
| 7 | `20261208000100_reconcile_phase_one_receipts.sql` | Reconciles generation-zero receipt metadata from partial rollouts and explicitly grants row-policy-scoped habit reads for Realtime. |

Review the target and migration ledger before each batch. The Supabase CLI bulk push applies pending migrations, so stage the intended batch in a migration workspace that contains its verified history and only the approved pending files. Compare the dry run with the approved batch and reconcile any manually applied records before continuing. [Supabase CLI migration reference](https://supabase.com/docs/reference/cli/supabase-db-push)

SQL Editor and direct SQL runs do not record a Supabase CLI migration version. Before the first CLI push, verify each manually applied migration against the live database, then mark each confirmed version applied with `supabase migration repair VERSION --status applied` in a staging-only workspace. Verify the target ref before repairing, check `supabase migration list`, and review `supabase db push --dry-run`. The base schema is outside the timestamped migration ledger. [Supabase CLI migration repair](https://supabase.com/docs/reference/cli/supabase-migration-repair)

## Staging acceptance

On December 8, 2026, the SQL Editor reported that the reviewed batch passed on `daybit-staging`. Hosted tests passed against this schema using two disposable accounts and three independent authenticated sessions. They covered create, edit, delete, Realtime delivery, offline queue replay alongside a concurrent check-in, duplicate-write protection, account isolation, and denial of founder access for a regular account. The staging Google provider handed off to Google, and the browser showed the signed-in workspace as synced. The staging reminder sender started successfully, and a separate disposable account passed subscription save, read-back, and removal. The migrations were applied with SQL, so reconcile the CLI ledger before using CLI push.

The owner confirmed **DAYBIT staging founder authorization and privacy passed** in the staging SQL Editor. The check verified that a regular session was denied, a temporarily allowlisted session received aggregate metrics and synthetic feedback, and responses omitted the test habit name and submitter identifiers. The transaction rolled back its synthetic account, feedback, and temporary access grant.

Chrome on macOS logged receipt, dispatch, and `Notification displayed` for real one-off pushes to the same existing staging subscription in the runs below. The tester saw neither a banner nor a Notification Center entry for those pushes, so user-visible delivery remained unverified. The one-off tool used the regular push delivery code and kept the recurring reminder schedule intact. All DAYBIT tabs were closed by 11:53:53 a.m. IST and reopening began at 11:55:18 a.m. IST with Chrome running throughout.

| Test | Push message received (IST) | Push event dispatched (IST) | Notification displayed (IST) |
|---|---|---|---|
| DAYBIT tab open | 11:49:50.928 a.m. | 11:49:50.929 a.m. | 11:49:50.936 a.m. |
| All DAYBIT tabs closed | 11:55:01.269 a.m. | 11:55:01.282 a.m. | 11:55:01.292 a.m. |

The earlier reminder worker used a fixed notification tag and could replace an earlier alert. For the 12:08:00 p.m. IST closed-tab repeat, a staging-only worker used a unique tag and set `requireInteraction: true`, matching the relevant options of the local display test. Chrome logged `Notification displayed` at 12:08:00.554 p.m. IST, and the tester confirmed seeing the macOS banner. That run verified visible delivery with the two options together.

The development worker now uses both tested options for regular reminders. The 12:27 p.m. IST run was inconclusive because the dispatch log lacked a timestamp and the tester could not confirm tab closure. The 1:31 p.m. IST tick found no due reminder.

**Normal-scheduler closed-tab delivery passed on December 8, 2026.** DAYBIT Settings showed `13:45` saved for `Asia/Calcutta`. The normal staging scheduler started at **1:45:00.002 p.m. IST**, finished at **1:45:01.989 p.m. IST**, and reported one send with zero expired, skipped, or failed deliveries. The tester confirmed that every DAYBIT tab was closed before the run, Chrome was still running with only its transport diagnostics open, and the DAYBIT reminder appeared in macOS Notification Center around 1:45 p.m. IST.

The hosted deletion check used two disposable accounts. It verified that deleting habit data left an intentionally empty workspace, old queued writes were fenced off, account deletion revoked the second session, and the other account's data remained accessible to its owner. The check cleaned up both test accounts.

An isolated PostgreSQL backup restore recovered all seven fixture migration versions, the synthetic account's check-in history, and its access controls. A queued check-in replayed twice produced one receipt. The Phase 8 candidate at `bc8cd3a` built using staging-only public configuration and contains the workspace APIs needed after the write cutover. Every precache hash matched for the December 8 staging worker (`235711460c6a000d0e8135e3`, 35 assets) and the local rollback worker (`fff207ee1569bc052307a0e0`, 33 assets). The restore used a local PostgreSQL fixture archive. The hosted provider restore remains deferred and unverified.

The HTTPS rollback rehearsal switched from the current worker to the actual Phase 8 build on a separate staging origin. Chrome accepted the worker update and retained the guest's December 8 check-in. The origin then returned to the current build. In a separate test against hosted staging with one disposable account, Phase 8 replayed the candidate's pending queue after a lost response and preserved a newer edit from another session. The current client then replayed a check-in queued by Phase 8. The rehearsal origin was shut down after verification.

1. **Completed on December 8.** The base schema and migration chain through `20261208000100` were verified on **daybit-staging**, project ref `kledrfcsyhofbwwkmsst`. Use the existing schema verification and staging acceptance results.
2. Reconcile manually applied versions if a future staging migration uses the Supabase CLI. Check the ledger and schema before any new SQL. Keep staging admin credentials separate from frontend configuration.
3. Run `npm run preview:staging` from `development`. Use `http://127.0.0.1:5175` in a separate Chrome profile with a staging account. The launcher reads `.env.staging.local` exclusively and builds the current checkout with its service worker. Check the new landing page, Google sign-in, `/privacy`, `/terms`, `/founder`, and offline launch.
4. Use two clean browser profiles with the same staging account and a third profile with a separate account. Use a unique synthetic habit so the row and receipts can be checked without inspecting unrelated records. Validate the following scenarios and record results.

   | Scenario | Expected evidence |
   |---|---|
   | CRUD and cross-device | Create in the first profile, observe it in the second with Realtime, edit from the second, verify the persisted edit in the first, and finally delete. If the realtime deletion is missed, reconnect or refocus and confirm it disappears. |
   | Offline replay | Go offline in one profile, check in and reload offline, then reconnect. Verify the check-in on the other profile and one receipt for that operation. Confirm an independent check-in from the other profile also survives. |
   | Isolation, exports and deletion | A different account cannot see the synthetic habit, export it, or call workspace RPCs for its owner. Intentionally empty lists stay empty. Verify data reset rejects prior-generation writes and account deletion removes owned rows and active sessions using a disposable staging account. |
   | Founder and feedback | A normal account is denied both founder RPCs. Explicitly allowlist a verified staging account, verify aggregate metrics and a synthetic feedback item, then remove test access where appropriate. Check that responses omit workspace names, personal histories, and submitter identifiers. |
   | Settings, installation and PWA | Check critical controls on desktop and mobile. Verify offline shortcuts, reload with a pending check-in, and a service worker update between supported builds. Use the exact artifact intended for rollback to rehearse replay on a migrated database. |
   | Closed-app Web Push | Follow the staging push runbook. Confirm a real reminder arrives after all DAYBIT tabs close. Disable it, verify removal on the server and browser, and verify another scheduled time stays silent. Confirm account deletion removes subscriptions using a disposable staging account. |

5. Use the pinned release and rollback builds above. Confirm the staging evidence still applies to any code or configuration changes in the final artifacts. The Phase 8 revision matches the completed HTTPS and offline queue replay rehearsal against the migrated staging database. Request explicit production approval before production verification or deployment.

When the hosted restore rehearsal resumes, use a verified empty non-production target. Review scheduled jobs, webhooks, and extensions before enabling any external operations. Verify migration history, synthetic data, Auth access, and replay with OAuth and reminder dispatch isolated from production. [Supabase logical backup and restore](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)

### Mobile reminder check

**Android closed-app Web Push passed on December 8, 2026.** A read-only staging query returned one matching active FCM subscription and one due reminder for **2:38 p.m. IST**. The normal sender started at **2:38:00.002 p.m. IST**, finished at **2:38:01.651 p.m. IST**, and logged one send with zero expired, skipped, or failed deliveries. The tester confirmed receiving the reminder on Android after leaving DAYBIT. The phone preview used only the staging Supabase project.

**Physical iPhone and iPad closed-app Web Push is deferred and unverified.** After launch, use an approved HTTPS preview connected only to `daybit-staging`, with its exact origin on the staging Auth redirect allowlist. On each device, add DAYBIT to the Home Screen from Safari, launch it from the icon, sign in, and save a test reminder with notifications allowed. Leave DAYBIT closed at the saved time. Record the device and OS, expected time and zone, normal scheduler send result, visible delivery, and whether tapping the reminder opens Today. After testing, shut down the temporary preview and remove its redirect entry. Keep the existing Android pass. Repeat staging delivery only if a release build or configuration change could affect it. [Web Push staging runbook](../supabase/push-reminders.md)

## Production checklist

Merging, accessing or changing production for the release, and any deployment require explicit owner approval. Verify the backup before deploying or applying migrations. Stop the release if the backup or compatible rollback artifact cannot be verified.

1. Verify the live project, actual deployed SHA, migration ledger, database export capability, approved maintenance window, and Vercel plan. Record a read-only baseline of existing account and habit counts and the applied migration versions. Use the pinned candidate and rollback revisions above. Record who can stop the release and switch to the rollback artifact.
2. **Take the pre-deployment backup.** Confirm the verified production project and take a fresh provider backup or confirm a recoverable point in time immediately before the cutover. If the plan lacks either, follow the provider's logical export procedure during the agreed window. Cover database roles, DAYBIT's public and private schemas and data, the needed Auth records, and the migration ledger. Back up any Storage objects separately. Record the backup ID or timestamp, target project, and recovery procedure. For an export, also verify coverage, compute checksums, and store the files encrypted with restricted access outside the repo. Keep credentials out of the release log. A hosted restore remains unverified for this release. [Supabase database backups](https://supabase.com/docs/guides/platform/backups) · [Supabase logical backup procedure](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
3. Pause automatic domain assignment before an authorized merge can trigger a deployment. Use `vercel deploy --prod --skip-domain` to prepare the pinned candidate and compatible rollback deployment. Restrict their URLs to release operators and record both IDs. Verify explicit production Supabase public configuration, the matching public push key, and every worker asset. Set `VITE_POLICY_EFFECTIVE_DATE` to the approved public launch date in `YYYY-MM-DD` format and verify both legal pages show it. Apply only the verified pending migrations, in the tested order. Keep the maintenance interval short because `00200` stops old direct writes. Check owner policies, grants, liveness, and the current RPCs. Preserve existing accounts and habit data. Provision founder access only for Rajkumar’s verified Auth UUID. [Vercel deploy options](https://vercel.com/docs/cli/deploy#skip-domain) · [Founder runbook](../supabase/founder-dashboard.md)
4. On the restricted release, smoke-test Google sign-in, habit persistence, isolation, offline replay, and founder access with authorized test accounts. Compare account and habit counts with the pre-deployment baseline, accounting for concurrent user activity and intentional test writes. Provision separate production VAPID credentials and the scheduler. Enable the matching public key and confirm a real scheduled reminder visibly arrives with DAYBIT closed on macOS Chrome and Android. Hold public promotion if any required smoke test or delivery fails. Promote the verified deployment with `vercel promote <verified-staged-production-deployment>`, then check the public origin and observe sync failures, reminder outcomes, and update errors during the release window. [Vercel promotion](https://vercel.com/docs/deployments/promoting-a-deployment)

## Rollback plan

| Trigger | Response |
|---|---|
| Migration transaction fails | Stop the release and check which versions committed before taking further action. Resolve the error on staging before another attempt. |
| Frontend-only failure after `00200` | Select the verified, schema-compatible rollback artifact. Use Instant Rollback if that deployment is eligible on the project's plan. If it is only a staged production deployment, promote that prepared deployment instead. The original `main` client uses direct writes and is incompatible. After `00400`, the rollback build must support workspace snapshots and data generations. |
| Founder issue after `00500` | Revoke the affected founder allowlist entry. If a frontend rollback is needed, use the pinned Phase 8 recovery build. Check the production-configured deployment before switching traffic. |
| Push delivery issue | Hold promotion or pause public rollout. Stop the sender and pause enrollment by removing the public VAPID key on the next frontend build. Keep the reminder tables in place and verify recovery with the existing VAPID pair. Phase 8 predates Web Push and serves as a habit-tracking fallback. Resume launch only after reminder delivery is verified again. |
| Database or isolation failure | Halt rollout, contain access or writes, and snapshot the affected state. Prefer a tested repair migration. If a restore is necessary, reconcile writes since the backup in isolation and obtain separate production restore approval. |

A Vercel rollback switches the frontend and keeps that artifact's environment configuration. Database changes remain in place. Verify the rollback build's target project, service-worker update, and pending queue replay before reopening normal use. Clearing browser site data can erase pending check-ins. [Vercel Instant Rollback](https://vercel.com/docs/instant-rollback)
