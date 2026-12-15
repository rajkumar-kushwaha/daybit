# DAYBIT

DAYBIT is an installable habit tracker. Check in each day, build routines at your own pace, and see how your progress adds up over weeks and months.

[Try DAYBIT](https://daybit-one.vercel.app) · [Privacy Policy](https://daybit-one.vercel.app/privacy) · [Terms](https://daybit-one.vercel.app/terms)

![DAYBIT desktop landing page with an interactive checklist populated by sample habits](docs/screenshots/desktop-light.png)

[Mobile dark theme](docs/screenshots/mobile-dark.png) · [Yearly heatmap preview](docs/screenshots/yearly-heatmap.png)

## Features

- Use the Today checklist or Focus mode, then review your history in calendar and spreadsheet views.
- See streaks, weekly reviews, monthly analytics, and a yearly heatmap.
- Track habits as a guest on one device, or sign in with Google to sync across devices. After the app is cached, offline check-ins wait to sync until you reconnect.
- Export habit history as CSV or JSON. Signed-in users can opt into Web Push reminders on supported browsers.

## Run locally

Use Node.js 22.6 or newer. This guest-mode example points the app at localhost and requires no Supabase account.

```sh
npm ci
npm test
export VITE_SUPABASE_URL=http://127.0.0.1:54321
export VITE_SUPABASE_ANON_KEY=synthetic-local-test-key
npm run build
npm run dev
```

For signed-in development, use a separate staging Supabase project and the public browser settings shown in [`.env.example`](.env.example). The staging launcher reads `.env.staging.local`. See the [release checklist](docs/release-checklist.md) and [reminder setup](supabase/push-reminders.md).

Built with React, TypeScript, Vite, Tailwind CSS, and Supabase.
