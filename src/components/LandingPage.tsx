import { useState } from 'react';
import { ArrowDown, ArrowRight, BookOpen, CalendarDays, Bell, Cloud, Download, Flame, Heart, Laptop, LockKeyhole, Menu, Plus, Smartphone, X } from 'lucide-react';
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '../lib/supportContact';
import { DaybitBrand } from './DaybitBrand';
import { LandingHeatmap, LandingReviews, MobilePreview, TrackerPreview } from './LandingProduct';
import './landing.css';

interface LandingPageProps {
  onStartApp: () => void;
  onOpenAuth?: () => void;
  onBackToApp?: () => void;
}

const links = [
  { id: 'how-it-works', label: 'How it works' },
  { id: 'features', label: 'Features' },
  { id: 'faq', label: 'FAQ' },
];

const steps = [
  { title: 'Pick a habit', detail: 'Choose something specific you want to do more often. Give it a monthly goal that fits your schedule.' },
  { title: 'Check in as you go', detail: 'Open Today and tick off what you did. Use Focus mode when you want the checklist on its own.' },
  { title: 'Review and adjust', detail: 'Look back at the week to see what you kept up with. Adjust your habits or goals as your routine changes.' },
];

const examples = [
  { icon: BookOpen, title: 'For students', detail: 'Read ten pages after class, review flashcards before dinner, or block out time to study.' },
  { icon: Laptop, title: 'For working days', detail: 'Plan tomorrow before signing off, take a walk after lunch, or spend twenty minutes on a course.' },
  { icon: Heart, title: 'For healthier routines', detail: 'Drink a glass of water after waking up, stretch in the evening, or take a short walk.' },
];

const faq = [
  ['Do I need an account to get started?', 'No. Start for free as a guest and your habits stay in this browser. If you later sign in with Google, you can choose whether to copy your guest habits into the account.'],
  ['Can I check in for yesterday?', 'Yes. Open Month, turn off the accountability lock, and select the date you want to correct. Turn it back on to limit edits to today.'],
  ['Will check-ins save without internet?', 'Open Daybit online first so it can prepare for offline use. You can then check in without a connection. Signed-in changes are saved on the device and sync when you reconnect.'],
  ['Can I install Daybit without an app store?', 'Yes. Choose Install Daybit in Settings. On iPhone, open Daybit in Safari and choose Add to Home Screen from the Share menu.'],
  ['Can reminders arrive when DAYBIT is closed?', 'Closed-app reminders worked in our tests on Chrome for macOS and on an Android phone. To set a reminder, sign in, choose a time in Settings under Reminders, and allow notifications. On iPhone and iPad, reminders require adding DAYBIT to the Home Screen and opening it from its icon. Closed-app delivery on those devices is still unverified.'],
  ['Can I export or delete my history?', 'Yes. Download a CSV or JSON file in Settings under Data & Sync. Privacy & Security lets you clear browser habit data as a guest, or delete synced habit data or your account when signed in.'],
];

export function LandingPage({ onStartApp, onOpenAuth, onBackToApp }: LandingPageProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div id="landing-top" className="lp-page">
      <a href="#landing-content" className="sr-only focus:not-sr-only">Skip to content</a>
      <header className="sticky top-0 z-20 border-b border-[var(--daybit-border)] bg-[var(--lp-page)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <a href="#landing-top" aria-label="Daybit home" className="inline-flex rounded-md"><DaybitBrand /></a>
          <nav aria-label="Product" className="hidden items-center gap-6 text-sm text-[var(--daybit-muted)] md:flex">
            {links.map(({ id, label }) => <a key={id} href={`#${id}`} className="hover:text-[var(--daybit-text)]">{label}</a>)}
          </nav>
          <div className="flex items-center gap-2">
            {onBackToApp && <button type="button" onClick={onBackToApp} className="daybit-quiet hidden lg:inline-flex">Back to Tracker</button>}
            {onOpenAuth && <button type="button" onClick={onOpenAuth} className="daybit-quiet hidden md:inline-flex">Sign In</button>}
            <button type="button" onClick={onStartApp} className="daybit-primary">Start Free</button>
            <button
              type="button"
              aria-label="Menu"
              aria-expanded={mobileNavOpen}
              aria-controls="landing-mobile-menu"
              className="daybit-quiet px-2 md:hidden"
              onClick={() => setMobileNavOpen((open) => !open)}
            >
              {mobileNavOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
        {mobileNavOpen && (
          <nav id="landing-mobile-menu" aria-label="Product" className="grid gap-1 border-t border-[var(--daybit-border)] px-4 py-2 text-sm md:hidden">
            {links.map(({ id, label }) => <a key={id} href={`#${id}`} className="daybit-quiet justify-start" onClick={() => setMobileNavOpen(false)}>{label}</a>)}
            {onOpenAuth && <button type="button" className="daybit-quiet justify-start" onClick={() => { setMobileNavOpen(false); onOpenAuth(); }}>Sign In to Sync</button>}
            {onBackToApp && <button type="button" className="daybit-quiet justify-start" onClick={() => { setMobileNavOpen(false); onBackToApp(); }}>Back to Tracker</button>}
          </nav>
        )}
      </header>
      <main id="landing-content">
        <section className="lp-shell lp-hero" aria-labelledby="landing-title">
          <div className="lp-hero-copy">
            <h1 id="landing-title">Small habits.<br /><span>Real progress.</span></h1>
            <p>Make time for the habits you want to keep. Check them off as you go, see what you’ve stuck with, and pick up where you left off.</p>
            <button type="button" onClick={onStartApp} className="lp-cta">Start tracking <ArrowRight size={17} aria-hidden="true" /></button>
            <small>Free to start. No account required.</small>
          </div>
          <TrackerPreview />
        </section>

        <section id="features" className="lp-band">
          <div className="lp-shell lp-section">
            <div className="lp-intro lp-reveal">
              <h2>See how your days add up</h2>
              <p>Open the checklist when you’re ready to check in. Zoom out when you want to see where you’re making progress.</p>
            </div>
            <div className="lp-feature-notes lp-reveal">
              <div><CalendarDays size={21} aria-hidden="true" /><h3>See the month your way</h3><p>Give each habit its own calendar or compare them by date in the spreadsheet. Try both in the preview above.</p></div>
              <div><LockKeyhole size={21} aria-hidden="true" /><h3>Stay with today</h3><p>Use Focus mode for a quieter checklist. The accountability lock keeps past dates from changing until you unlock them.</p></div>
            </div>
            <article className="lp-feature lp-reveal" aria-labelledby="landing-heatmap">
              <div className="lp-intro">
                <h3 id="landing-heatmap">A year of showing up</h3>
                <p>See stretches of consistency and days you skipped. Select a square for the day’s details, or filter to one habit.</p>
              </div>
              <LandingHeatmap />
              <a className="lp-text-link inline-flex sm:hidden" href="#landing-reviews">Continue to weekly review <ArrowDown size={15} aria-hidden="true" /></a>
            </article>
            <article id="landing-reviews" className="lp-feature lp-reveal" aria-labelledby="landing-weekly">
              <div className="lp-intro">
                <h3 id="landing-weekly">Make sense of the week</h3>
                <p>Compare this week with the same days last week, see which habits went well, and check your completion rate for the month.</p>
              </div>
              <LandingReviews />
            </article>
          </div>
        </section>

        <section id="how-it-works" className="lp-shell lp-section lp-reveal">
          <div className="lp-intro"><h2>How it works</h2></div>
          <ol className="lp-three lp-steps">
            {steps.map(({ title, detail }) => <li key={title}><h3>{title}</h3><p>{detail}</p></li>)}
          </ol>
        </section>

        <section className="lp-band">
          <div className="lp-shell lp-section lp-reveal">
            <div className="lp-intro"><h2>Fits the day you already have</h2></div>
            <div className="lp-three lp-example-grid">
              {examples.map(({ icon: Icon, title, detail }) => <article key={title}><Icon size={22} aria-hidden="true" /><h3>{title}</h3><p>{detail}</p></article>)}
            </div>
          </div>
        </section>

        <section id="devices" className="lp-shell lp-section lp-device-layout lp-reveal">
          <div className="lp-intro">
            <h2>Take your routine with you</h2>
            <p>Use the wider tracker on your computer or check in from your phone. Install Daybit from Settings for quick access from your home screen.</p>
            <ul className="lp-device-list">
              <li><Smartphone size={20} aria-hidden="true" /><span><strong>Open it offline</strong>Once Daybit is ready for offline use, you can still see saved habits and check them off.</span></li>
              <li><Cloud size={20} aria-hidden="true" /><span><strong>Sync with Google sign-in</strong>Use the same Daybit account on your devices. Check-ins made offline sync when you reconnect.</span></li>
              <li><Bell size={20} aria-hidden="true" /><span><strong>Get a reminder at the time you choose</strong>Sign in and opt in on a supported device to receive push reminders, even when DAYBIT is closed.</span></li>
            </ul>
          </div>
          <MobilePreview />
        </section>

        <section id="privacy-and-data" className="lp-band">
          <div className="lp-shell lp-section lp-reveal">
            <div className="lp-intro"><h2>Your habits are yours</h2><p>Choose where you keep them. You can take a copy with you whenever you need one.</p></div>
            <div className="lp-three lp-example-grid">
              <article><Laptop size={22} aria-hidden="true" /><h3>Start as a guest</h3><p>Guest habits stay in this browser. If you clear its site data, the guest workspace goes with it.</p></article>
              <article><Download size={22} aria-hidden="true" /><h3>Export your history</h3><p>Download your habits and check-in dates as a CSV for spreadsheets or JSON for a structured copy.</p></article>
              <article><LockKeyhole size={22} aria-hidden="true" /><h3>Manage what’s stored</h3><p>Clear guest data or use a signed-in account to delete synced habit data or the account itself.</p></article>
            </div>
            <a href="/privacy" className="lp-text-link inline-flex">Read the Privacy Policy <ArrowRight size={16} aria-hidden="true" /></a>
          </div>
        </section>

        <section id="faq" className="lp-shell lp-section lp-faq lp-reveal">
          <div className="lp-intro"><h2>Frequently asked questions</h2></div>
          <div className="lp-faq-list">
            {faq.map(([question, answer]) => <details key={question}><summary>{question}<Plus size={18} aria-hidden="true" /></summary><p>{answer}</p></details>)}
            <details id="support">
              <summary>How do I get help?<Plus size={18} aria-hidden="true" /></summary>
              <p>Email <a className="underline underline-offset-2" href={SUPPORT_MAILTO}>{SUPPORT_EMAIL}</a> for support or privacy questions. If you’re signed in, you can also report a bug or request a feature under Help &amp; Feedback in Settings.</p>
            </details>
          </div>
        </section>

        <section className="lp-shell lp-closing lp-reveal">
          <div>
            <Flame size={27} strokeWidth={1.6} aria-hidden="true" />
            <h2>What’s one habit you’ll do today?</h2>
            <p>Give it a name and make your first check-in.</p>
            <button type="button" onClick={onStartApp} className="lp-cta">Start tracking <ArrowRight size={17} aria-hidden="true" /></button>
          </div>
        </section>
      </main>
      <footer className="lp-footer">
        <div className="lp-shell">
          <a href="#landing-top" aria-label="Daybit home"><DaybitBrand compact /></a>
          <nav aria-label="Footer">
            <a href="#features">Features</a><a href="#devices">Install Daybit</a><a href={SUPPORT_MAILTO}>Email support</a>
            <a href="/privacy">Privacy Policy</a><a href="/terms">Terms</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
