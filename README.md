# 🔥 DAYBIT

DAYBIT is a free, offline-capable habit tracker. Use it as a guest, or sign in with Google to sync habits across devices.

## What DAYBIT does

- Check in on today’s habits, use Focus mode, or browse the month in calendar and spreadsheet views.
- Track streaks, review weekly progress, and see yearly activity for all habits or one habit.
- Keep past dates locked by default. Unlock them when you need to correct a check-in.
- Reorder habits by dragging or using the Up and Down arrow keys on a reorder handle.
- Manage appearance, reminders, installation, data export, and deletion in **Settings**. Reminders run while DAYBIT is open. Device notifications require browser permission.
- Read the Privacy Policy at `/privacy` and Terms at `/terms`. Signed-in users can send private bug reports and feature requests in Settings.
- Authorized founders can use `/founder` to view aggregate metrics and submitted feedback. Access is enforced by the database and must be provisioned by an operator.

## Local development

Use Node.js 22.6 or newer and npm. The regression tests run against synthetic data, fake IndexedDB, and embedded PostgreSQL. They require no Supabase account.

```sh
npm ci
npm test
npm run build
```

Before opening the app locally, set both variables from [`.env.example`](.env.example) in an ignored `.env.local` file. Use a separate staging project for cloud features. For a guest-only local preview you can point at localhost with a synthetic public key, as shown below. The current app includes a bundled Supabase fallback, so leaving the variables unset does not isolate a preview. Use only a public browser key in `VITE_*`; these variables are embedded in the client build.

```sh
VITE_SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_ANON_KEY=synthetic-local-test-key npm run dev
```

For PWA verification, build with the same isolated environment values and use `npm run preview` on localhost. The production build generates the release service worker and asset manifest. The Vite development server does not register it.

### Local staging

Run `npm run dev:staging` on `development` and open `http://127.0.0.1:5174/?landing=true` to see the landing page from the current checkout. Use the exact loopback origin for the staging Google OAuth redirect and a separate browser profile with a synthetic staging account.

In the **daybit-staging** Supabase dashboard, copy the Project URL from **Connect** and the publishable or legacy `anon` key from **Settings → API Keys** into the ignored `.env.staging.local` file. Use `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. The launcher creates the file with the staging URL and an empty key if needed. It reads only that file and refuses to start unless the URL matches the dedicated staging project. Only the public browser key belongs in this file.

Run `npm run preview:staging` and open `http://127.0.0.1:5175` to test the current production build and service worker on the staging backend. Use the complete migration chain listed in the [release checklist](docs/release-checklist.md) for signed-in testing. For closed-app reminders, follow the [Web Push runbook](supabase/push-reminders.md).

## Install, sync, and recovery

Open DAYBIT online and let installation finish before trying an offline launch. In Safari on iPhone use **Share → Add to Home Screen**. In compatible browsers use the install action or **Settings → App installation**. Available app shortcuts open Today, Month, or Stats. When the app offers **Reload to update**, pending signed-in check-ins stay in the local queue.

Guest and signed-in data are kept separately. You can explicitly copy guest habits into an account. Signing out returns to the guest workspace. CSV and JSON exports include the current workspace’s history available on that device. A legacy browser recovery download is available when there is older local data. See [migration and recovery notes](supabase/habit-sync-rollout.md).

## Project layout

| Path | Purpose |
|---|---|
| `src/components/` | Tracker, analytics, Settings, privacy pages, and the founder dashboard |
| `src/hooks/`, `src/lib/` | Local storage, account sessions, sync, reminders, and activity collection |
| `src/utils/` | Calendar, habit analytics, reordering, and export |
| `build/` | Vite service-worker generation and offline release cache |
| `supabase/` | Baseline schema, ordered migrations, and database runbooks |
| `tests/` | Regression and isolated database checks |

React, TypeScript, Vite, and Tailwind power the interface. Supabase provides Auth, PostgreSQL, and Realtime. Recharts renders tracker analytics.

## Release and deployment

Use the [release checklist and rollback plan](docs/release-checklist.md) before applying migrations or serving a new build. For the private dashboard, see [founder access and metric definitions](supabase/founder-dashboard.md).
