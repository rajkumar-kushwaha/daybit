# DAYBIT Web Push staging runbook

DAYBIT saves one daily schedule per opted-in browser subscription. The saved local time and IANA time zone determine the next delivery. Users should open Settings and save again after changing time zones. On daylight-saving transitions, a skipped time shifts forward by the gap and a repeated time uses the later occurrence. Old open-app preferences supply only a suggested time. They never enroll anyone in push.

## Prepare an isolated staging environment

1. Use the verified staging Supabase project and an HTTPS staging origin. For desktop Chrome testing on the same machine, `npm run preview:staging` serves the current service worker on the trusted loopback origin at `http://127.0.0.1:5175`. Use a separate HTTPS origin for a physical mobile device. Configure staging Google OAuth before testing signed-in reminders. Apply the complete [migration chain](../docs/release-checklist.md#database-dependency-order) in order. Verify account deletion and session revocation remove the applicable rows.
2. Generate a dedicated staging VAPID pair with `npx --no-install web-push generate-vapid-keys` after `npm ci`. Use an operator-controlled `mailto:` address or HTTPS contact URL as the VAPID subject. Keep the private key in the worker's secret store. Save the pair securely since changing it can require users to opt in again.
3. Set the staging frontend's `VITE_PUSH_PUBLIC_KEY` to that public key. For the loopback preview, enter it in the ignored `.env.staging.local` file and restart the launcher. On an HTTPS staging host, rebuild the frontend with its staging configuration. Confirm the new service worker activates. Leave `VITE_PUSH_PUBLIC_KEY` unset on frontends where dispatch is not configured.
4. Configure a separate Node worker with the following environment variables. Set these explicitly in the worker runtime. The script reads process environment variables and does not load the frontend's `.env` or use its fallback configuration.

   | Variable | Value |
   |---|---|
   | `DAYBIT_PUSH_SUPABASE_URL` | Staging Supabase project URL |
   | `DAYBIT_PUSH_SUPABASE_SERVICE_ROLE_KEY` | Staging service-role key, kept server-side |
   | `DAYBIT_PUSH_VAPID_SUBJECT` | Operator-controlled VAPID contact |
   | `DAYBIT_PUSH_VAPID_PUBLIC_KEY` | Same public key as the staging frontend |
   | `DAYBIT_PUSH_VAPID_PRIVATE_KEY` | Matching private key, kept server-side |

5. Install the repository dependencies on the worker using `npm ci --omit=dev`, then run `npm run push:send`. Schedule the same command every minute on the staging worker host. The command is a one-shot job with no public HTTP endpoint. Give the worker outbound HTTPS access to staging Supabase and the supported browser push providers. Neither the service-role key nor the private VAPID key belongs in a `VITE_` variable or the frontend build.
6. Verify a real notification on each supported browser you plan to advertise. Sign in, set a time a few minutes ahead, opt in, allow permission, and close all DAYBIT windows before the due time. On iPhone and iPad, add DAYBIT to the Home Screen, launch it from the icon, and grant permission there. Check that tapping the notification opens Today. Verify denied permission, uninstalled iOS or iPadOS, guest mode, changing time, disabling, sign-out, and account deletion. Confirm disable stops that device and account deletion stops every device. Also verify the client and server agree about disabled schedules after an expired provider subscription.

## Delivery and removal behavior

- A database transaction claims up to 100 due schedules and advances their next delivery before sending. Overlapping workers cannot claim the same occurrence. Monitor job duration, failures, and schedule backlog in staging before relying on the default batch size for production traffic.
- Delivery is best effort. Stale occurrences more than ten minutes late are skipped, and each provider request has a ten-minute TTL. A crash or transient provider error can miss a reminder for that day. The worker does not retry an ambiguous send automatically.
- The worker checks that a claimed schedule is still current before contacting the provider. A notification already accepted or in flight cannot be recalled. HTTP 404 or 410 removes the matching expired subscription. Dispatch logs only aggregate outcomes.
- Schedules are linked to the live sign-in session used to save them. Removing that session or deleting the account cascades to its subscription records. If an expired or revoked session cannot receive reminders, sign in and save the schedule again.
- To pause delivery, stop the scheduled worker. Keep the private table and migration in place. Disable reminder opt-in on any frontend whose worker remains paused. To rotate VAPID, verify re-enrollment on staging first.

References: [WebKit Home Screen Web Push](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) and [web-push VAPID configuration](https://github.com/web-push-libs/web-push).
