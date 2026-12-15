import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { DaybitBrand } from './DaybitBrand';
import { useTheme } from '../hooks/useTheme';
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '../lib/supportContact';
import './policy-pages.css';

type PolicySection = {
  id: string;
  title: string;
  paragraphs: ReactNode[];
};

const privacy: PolicySection[] = [
  {
    id: 'browser-storage',
    title: 'Guest use and browser storage',
    paragraphs: [
      'You can track habits without signing in. Guest habit details and check-ins stay in the browser where you entered them. DAYBIT also uses browser storage for settings such as theme and reminders, and caches app files so it can open offline after an initial online visit.',
      'Clearing site data can remove guest habits, local settings, cached app files, and changes that have not synced. If you sign in later, DAYBIT only copies your guest habits into your account when you choose to import them.',
    ],
  },
  {
    id: 'account-and-sync',
    title: 'Google sign-in and Supabase sync',
    paragraphs: [
      'DAYBIT uses Google for sign-in and Supabase Auth to manage your DAYBIT session. Your account has an identifier, and DAYBIT can display the name and email address supplied through sign-in. Your browser stores session information and a limited profile so it can recognize your account on this device.',
      'Supabase stores the habits and check-ins you sync, along with records that help prevent duplicate changes. DAYBIT keeps an account-specific copy and pending changes in the browser so you can check in offline. Changes sync when the app reconnects and can access your account.',
    ],
  },
  {
    id: 'product-analytics',
    title: 'Product analytics',
    paragraphs: [
      'When you use the signed-in tracker online, DAYBIT records your account ID and the day in UTC. The same daily record tracks whether you opened the weekly review, yearly heatmap, or Focus mode, or requested a habit export. Guest activity is outside this product analytics system.',
      'Authorized founder accounts can see totals for registrations, activity, retention, habits and check-ins, and use of those features. The activity record contains no email addresses, habit names, or export contents. The analytics database prunes records outside its 90-day window when new activity is processed. Deleting your account removes your activity records from the active database.',
    ],
  },
  {
    id: 'reminders-and-feedback',
    title: 'Reminders and feedback',
    paragraphs: [
      'Push reminders are optional and require a signed-in account and browser permission. To schedule one, DAYBIT stores the browser’s push endpoint and encryption details, the associated account and sign-in session, and the time and time zone you save. The browser’s push service receives a generic reminder without habit names or check-in history.',
      'Turning off reminders removes this device’s schedule from DAYBIT. Deleting your account removes all its saved push subscriptions from the active database.',
      'If you submit a bug report or feature request, DAYBIT stores the report type, message, submission time, and your account ID. Authorized maintainers can read the message. DAYBIT does not attach habit history to a report automatically. Leave passwords and private habit details out of your message.',
    ],
  },
  {
    id: 'export-and-deletion',
    title: 'Exporting and deleting your data',
    paragraphs: [
      'In Settings, open Data & Sync to download the current workspace’s habits and check-ins as CSV or JSON. Signed-in exports use the account data available on this device. If DAYBIT finds older browser habit data, it may also offer a separate recovery download.',
      'Under Privacy & Security, guests can delete browser habit data. Signed-in users can clear synced habits and check-ins while keeping the account and submitted feedback, or delete the account. Account deletion removes the DAYBIT account, synced habit history, submitted feedback, and activity records from the active database. Guest data remains separate.',
      'Another device may still hold an offline copy until it reconnects or its site data is cleared. Files you downloaded remain wherever you saved them.',
    ],
  },
  {
    id: 'service-providers',
    title: 'Service providers and stored copies',
    paragraphs: [
      'The website is delivered through a hosting service. Your browser may request fonts from Google Fonts. Google handles the Google sign-in step, and Supabase handles DAYBIT authentication and cloud data.',
      'Account and habit deletion apply to the active DAYBIT database. Hosting and database services may keep operational logs or backup copies under their own retention settings.',
    ],
  },
  {
    id: 'privacy-questions',
    title: 'Privacy questions and support',
    paragraphs: [
      <>For privacy questions or help with DAYBIT, email <a href={SUPPORT_MAILTO}>{SUPPORT_EMAIL}</a>. You can contact us as a guest, while signed out, or after deleting your account.</>,
    ],
  },
];

const terms: PolicySection[] = [
  {
    id: 'using-daybit',
    title: 'Using DAYBIT',
    paragraphs: [
      'DAYBIT is a habit tracker for recording routines and checking your progress. You can use it for free as a guest or sign in to sync your habits. Use DAYBIT lawfully and respect other people’s accounts and data.',
    ],
  },
  {
    id: 'accounts-and-devices',
    title: 'Accounts and shared devices',
    paragraphs: [
      'Use a Google account you control. Protect access to your Google sign-in and to any device that holds your DAYBIT data. On a shared device, sign out when you finish. Signing out does not clear guest habits or every copy stored by the browser.',
      <>The <a href="/privacy">Privacy Policy</a> explains how DAYBIT handles account information, browser storage, sync, and product analytics.</>,
    ],
  },
  {
    id: 'offline-and-sync',
    title: 'Offline access and sync',
    paragraphs: [
      'Open DAYBIT online first so your browser can prepare it for offline use. Offline access depends on the app files and habit data saved on that device. Signing in and syncing also depend on an internet connection and the services DAYBIT uses.',
      'Keep the browser’s site data in place until pending changes have synced if you want those changes to reach your account. Clearing site data can remove unsynced changes and guest history.',
    ],
  },
  {
    id: 'keeping-and-removing-data',
    title: 'Keeping or removing your data',
    paragraphs: [
      'You can export habits and check-ins as CSV or JSON from Data & Sync in Settings. Save a copy before deleting anything you want to keep. An export contains the habit data available to the current workspace on this device.',
      'Use Privacy & Security in Settings to delete guest habit data, clear synced habits while keeping your account, or delete the DAYBIT account. DAYBIT asks you to confirm destructive actions. Deleted records cannot be restored through the app.',
    ],
  },
  {
    id: 'feedback-and-help',
    title: 'Feedback and help',
    paragraphs: [
      'Signed-in users can report a bug or request a feature from Help & Feedback in Settings. Your message helps maintainers understand the issue. A submission does not guarantee a reply, a fix, or a new feature.',
    ],
  },
];

const effectiveDay = import.meta.env.VITE_POLICY_EFFECTIVE_DATE;
const effectiveDate = typeof effectiveDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(effectiveDay)
  ? new Date(`${effectiveDay}T00:00:00Z`)
  : null;
const effectiveLabel = effectiveDate && Number.isFinite(effectiveDate.getTime()) && effectiveDate.toISOString().slice(0, 10) === effectiveDay
  ? new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(effectiveDate)
  : null;

export function PolicyPages({ page }: { page: 'privacy' | 'terms' }) {
  useTheme();
  const isPrivacy = page === 'privacy';
  const title = isPrivacy ? 'Privacy Policy' : 'Terms of Service';
  const sections = isPrivacy ? privacy : terms;
  const otherTitle = isPrivacy ? 'Terms of Service' : 'Privacy Policy';
  const otherUrl = isPrivacy ? '/terms' : '/privacy';
  const updated = isPrivacy
    ? { date: '2026-12-13', label: 'December 13, 2026' }
    : { date: '2026-12-07', label: 'December 7, 2026' };

  useEffect(() => {
    document.title = `${title} · DAYBIT`;
  }, [title]);

  return (
    <div className="policy-page" id="policy-top">
      <a className="sr-only focus:not-sr-only policy-skip" href="#policy-content">Skip to content</a>
      <header className="policy-header">
        <nav className="policy-shell" aria-label="DAYBIT">
          <a href="/" aria-label="Daybit home"><DaybitBrand compact /></a>
          <a className="policy-back" href="/"><ArrowLeft size={16} aria-hidden="true" /> Back to DAYBIT</a>
        </nav>
      </header>
      <main className="policy-shell policy-main" id="policy-content" tabIndex={-1}>
        <header className="policy-intro">
          <h1>{title}</h1>
          <p>{isPrivacy ? 'How DAYBIT handles your information, where it’s stored, and what you can control.' : 'What to know about using DAYBIT, syncing your habits, and keeping a copy of your history.'}</p>
          {isPrivacy && <p>DAYBIT is operated by Rajkumar Kushwaha.</p>}
          <dl className="policy-dates">
            <div><dt>Effective date</dt><dd>{effectiveLabel ? <time dateTime={effectiveDay}>{effectiveLabel}</time> : 'Pending publication'}</dd></div>
            <div><dt>Last updated</dt><dd><time dateTime={updated.date}>{updated.label}</time></dd></div>
          </dl>
        </header>
        <div className="policy-grid">
          <nav className="policy-contents" aria-labelledby="policy-contents-title">
            <h2 id="policy-contents-title">On this page</h2>
            <ol>
              {sections.map(({ id, title: label }, index) => (
                <li key={id}><a href={`#${id}`}><span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>{label}</a></li>
              ))}
            </ol>
            <a className="policy-other" href={otherUrl}>{otherTitle}<ArrowRight size={15} aria-hidden="true" /></a>
          </nav>
          <article className="policy-article" aria-label={title}>
            {sections.map(({ id, title: label, paragraphs }, index) => (
              <section key={id} aria-labelledby={id}>
                <h2 id={id} tabIndex={-1}><span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>{label}</h2>
                {paragraphs.map((paragraph, paragraphIndex) => <p key={paragraphIndex}>{paragraph}</p>)}
              </section>
            ))}
          </article>
        </div>
      </main>
      <footer className="policy-footer">
        <nav className="policy-shell" aria-label="Footer">
          <a href="/"><DaybitBrand compact /></a>
          <div><a href="/privacy" aria-current={isPrivacy ? 'page' : undefined}>Privacy Policy</a><a href="/terms" aria-current={!isPrivacy ? 'page' : undefined}>Terms of Service</a><a href="#policy-top">Back to top</a></div>
        </nav>
      </footer>
    </div>
  );
}
