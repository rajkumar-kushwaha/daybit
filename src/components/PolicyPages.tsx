import { DaybitBrand } from './DaybitBrand';
import { useTheme } from '../hooks/useTheme';

const privacy = [
  {
    title: 'Guest and account data',
    text: 'Guest habits, check-ins, appearance, and reminder preferences are saved in your browser. Daybit keeps a local account cache and a queue of unsynced changes so signed-in tracking can work offline. Daybit also stores sign-in information needed to keep your account available on this device.',
  },
  {
    title: 'Sign-in and synchronization',
    text: 'Signing in uses Google and Supabase Auth. Daybit can display the name and email address supplied by your Google account. Supabase stores the habits and history in your Daybit account, along with synchronization records used to avoid applying the same change twice. You choose whether to copy guest habits into the account.',
  },
  {
    title: 'Reminders and feedback',
    text: 'Reminders use this device’s local clock while Daybit is open. Device notifications require browser permission. If you send a bug report or feature request, Daybit stores the message, submission time, and associated account for authorized maintainers to review. A report does not automatically include habit history.',
  },
  {
    title: 'Service usage statistics',
    text: 'When you use the signed-in tracker online, Daybit records your account and UTC day, plus whether you opened a weekly review, yearly heatmap, or Focus mode, or requested a data export that day. This does not include habit names, email addresses, or the contents of exports. Daybit uses these records to calculate overall activity and retention. Records older than the 90-day reporting window are pruned on later activity, and account deletion removes your usage records from the active database.',
  },
  {
    title: 'Downloads, recovery, and deletion',
    text: 'Settings lets you download your workspace as CSV or JSON. Older browser habit data may be available through a separate recovery download. You can delete guest habit data on this browser, clear synced habits while keeping your account, or delete your Daybit account and submitted feedback. Other devices may retain cached copies until they reconnect or you clear their site data. Files you downloaded remain wherever you saved them.',
  },
  {
    title: 'Services and retention',
    text: 'Daybit is delivered by its hosting provider. The browser may request fonts from Google Fonts. Google handles Google sign-in, and Supabase handles Daybit accounts and sync. Deletion removes the applicable records from the active Daybit database. Hosting or database backups and operational logs may persist according to the providers’ retention settings.',
  },
  {
    title: 'Questions',
    text: 'Use Settings → Feedback to send a question about Daybit’s data handling. Leave passwords and private habit details out of your message.',
  },
];

const terms = [
  {
    title: 'Using Daybit',
    text: 'Daybit helps you organize habits and record your own check-ins. It is currently free to use in guest mode or with an optional account. Use Daybit lawfully and respect other users’ accounts and data.',
  },
  {
    title: 'Your account and information',
    text: 'Use an account you control and protect access to your device and Google sign-in. Daybit uses the information you provide to run the tracker and review feedback as described in the Privacy Policy.',
  },
  {
    title: 'Availability and copies of your data',
    text: 'Access depends on your device, browser, and the services Daybit uses. Browser storage can be cleared, and offline changes sync when the app can reconnect. Use Settings to download a copy of history you want to keep. Deleting your habits or account is permanent in the active Daybit database.',
  },
  {
    title: 'Feedback',
    text: 'You can submit bug reports and feature requests in Settings. A submission can help maintainers improve Daybit. It does not guarantee a reply, fix, or future feature.',
  },
];

export function PolicyPages({ page }: { page: 'privacy' | 'terms' }) {
  useTheme();
  const title = page === 'privacy' ? 'Privacy Policy' : 'Terms of Use';
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-8 sm:py-12">
      <nav aria-label="Daybit" className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <a href="/" aria-label="Daybit home"><DaybitBrand /></a>
        <a href={page === 'privacy' ? '/terms' : '/privacy'} className="daybit-secondary">
          {page === 'privacy' ? 'Terms of Use' : 'Privacy Policy'}
        </a>
      </nav>
      <article className="daybit-panel space-y-5 p-5 sm:p-8">
        <h1 className="daybit-section-title">{title}</h1>
        {(page === 'privacy' ? privacy : terms).map(({ title: section, text }) => (
          <section key={section} className="space-y-2 border-t border-[var(--daybit-border)] pt-4">
            <h2 className="text-base font-semibold">{section}</h2>
            <p className="text-sm leading-relaxed text-[var(--daybit-muted)]">{text}</p>
          </section>
        ))}
      </article>
    </main>
  );
}
