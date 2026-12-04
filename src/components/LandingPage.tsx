import { useState } from 'react';
import { Activity, ArrowRight, BookOpen, Calendar, Check, Download, Droplet, Flame, Menu, Plus, Smartphone, X } from 'lucide-react';
import { DaybitBrand } from './DaybitBrand';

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
  { title: 'Pick a habit', detail: 'Start with a suggestion or add your own. Set a monthly goal that fits your schedule.' },
  { title: 'Check it off', detail: 'Open Today and mark what you did. Use Focus Mode when all you want is the checklist.' },
  { title: 'Review your week', detail: 'See which habits you kept up with and how this week compares with the last.' },
];

const features = [
  { icon: Calendar, title: 'See your month at a glance', detail: 'Give each habit its own calendar or compare every habit side by side in a table.' },
  { icon: Flame, title: 'Spot patterns over time', detail: 'See your streaks, track progress toward monthly goals, and explore a full year of check-ins on the heatmap.' },
  { icon: Smartphone, title: 'Check in offline', detail: 'Install Daybit to open it without a connection. If you’re signed in, offline check-ins sync when you reconnect.' },
  { icon: Download, title: 'Take your history with you', detail: 'Download your habits and check-in dates as CSV for a spreadsheet or JSON for a structured copy.' },
];

const faq = [
  ['Do I need an account?', 'You can start for free as a guest. Guest habits are saved in this browser, so clearing its site data removes them. Sign in with Google to sync across devices. You can choose whether to copy your guest habits into your account.'],
  ['Can I check in for yesterday?', 'Yes. In the Month view, turn off the accountability lock and select the day you want to correct. Turn the lock back on to limit check-ins to today.'],
  ['How do I install Daybit?', 'Open Settings and choose Install Daybit. On iPhone, you can also open Daybit in Safari and choose Add to Home Screen from the Share menu. Open the installed app online first so it can finish preparing for offline use.'],
  ['How do I change the order of my habits?', 'Open the three-dot menu and choose Reorder Habits. Drag the six-dot handle, or focus it and press the Up or Down arrow key.'],
  ['Can I download or delete my data?', 'Yes. Use Data export in Settings to download your history. The privacy controls there let you clear guest data or, when signed in, delete your synced habit data or your account.'],
];

const previewHabits = [
  { name: 'Read 20 pages', category: 'Learning', target: 25, icon: BookOpen },
  { name: 'Morning workout', category: 'Fitness', target: 22, icon: Activity },
  { name: 'Drink more water', category: 'Health', target: 28, icon: Droplet },
];

function TrackerPreview() {
  const [checked, setChecked] = useState([true, true, false]);
  const total = checked.filter(Boolean).length;
  return (
    <section aria-label="Interactive tracker preview" className="daybit-panel overflow-hidden shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--daybit-border)] px-5 py-4 sm:px-6">
        <h2 className="font-semibold tracking-tight">Today</h2>
        <span className="text-sm text-[var(--daybit-muted)]">Interactive preview</span>
      </div>
      <div className="px-5 pt-5 sm:px-6 sm:pt-6">
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <span className="text-sm font-medium text-[var(--daybit-muted)]">Daily progress</span>
          <span aria-live="polite" className="text-sm font-semibold tabular-nums">{total} of {checked.length} done</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-[var(--daybit-subtle)]">
          <div className="h-full rounded-full bg-[var(--daybit-progress)] transition-[width]" style={{ width: `${100 * total / checked.length}%` }} />
        </div>
      </div>
      <ul className="divide-y divide-[var(--daybit-border)] px-5 py-2 sm:px-6">
        {previewHabits.map(({ name, category, target, icon: Icon }, index) => (
          <li key={name}>
            <button
              type="button"
              aria-pressed={checked[index]}
              onClick={() => setChecked((current) => current.map((value, i) => i === index ? !value : value))}
              className="flex w-full items-center gap-3 rounded-lg py-3.5 text-left hover:bg-[var(--daybit-subtle)]"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--daybit-subtle)] text-[var(--daybit-muted)]">
                <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{name}</span>
                <span className="block text-xs text-[var(--daybit-muted)]">{category} · {target} days/month</span>
              </span>
              <span className={`grid size-6 shrink-0 place-items-center rounded-full border ${checked[index] ? 'border-emerald-700 bg-emerald-700 text-white dark:border-emerald-400 dark:bg-emerald-400 dark:text-slate-950' : 'border-slate-300 dark:border-slate-600'}`}>
                {checked[index] && <Check size={14} strokeWidth={2.4} aria-hidden="true" />}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function LandingPage({ onStartApp, onOpenAuth, onBackToApp }: LandingPageProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  return (
    <div id="landing-top" className="min-h-screen text-[var(--daybit-text)]">
      <header className="sticky top-0 z-20 border-b border-[var(--daybit-border)] bg-[var(--daybit-page)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <a href="#landing-top" aria-label="Daybit home" className="inline-flex rounded-md"><DaybitBrand /></a>
          <nav aria-label="Product" className="hidden items-center gap-6 text-sm text-[var(--daybit-muted)] md:flex">
            {links.map(({ id, label }) => <a key={id} href={`#${id}`} className="hover:text-[var(--daybit-text)]">{label}</a>)}
          </nav>
          <div className="flex items-center gap-2">
            {onBackToApp && <button type="button" onClick={onBackToApp} className="daybit-quiet hidden lg:inline-flex">Back to Tracker</button>}
            {onOpenAuth && <button type="button" onClick={onOpenAuth} className="daybit-quiet hidden md:inline-flex">Sign In</button>}
            <button type="button" onClick={onStartApp} className="daybit-primary">Start free</button>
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
      <main className="mx-auto max-w-6xl px-4 sm:px-8">
        <section className="grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[1.12fr_1fr] lg:gap-14 lg:py-28" aria-labelledby="landing-title">
          <div>
            <h1 id="landing-title" className="text-balance text-[clamp(2.375rem,4.4vw,4rem)] font-semibold leading-[1.04] tracking-[-0.055em]">
              Build better habits. <span className="block text-amber-800 dark:text-amber-300">One day at a time.</span>
            </h1>
            <p className="mt-6 max-w-[42ch] text-base leading-relaxed text-[var(--daybit-muted)] sm:text-lg">Build routines that stick. Check off your daily habits, see how you’re doing over time, and keep tracking even when you’re offline.</p>
            <div className="mt-7">
              <button type="button" onClick={onStartApp} className="daybit-primary min-h-11 gap-2 px-5">Open Daybit <ArrowRight size={16} aria-hidden="true" /></button>
            </div>
          </div>
          <TrackerPreview />
        </section>

        <section id="how-it-works" className="scroll-mt-24 border-t border-[var(--daybit-border)] py-12 sm:py-16">
          <h2 className="mb-6 text-2xl font-semibold tracking-tight sm:mb-8 sm:text-3xl">How it works</h2>
          <ol className="grid gap-6 sm:grid-cols-3 sm:gap-8">
            {steps.map(({ title, detail }) => (
              <li key={title} className="border-l-2 border-[var(--daybit-border)] pl-4">
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1.5 max-w-[38ch] text-sm leading-relaxed text-[var(--daybit-muted)]">{detail}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="features" className="scroll-mt-24 border-t border-[var(--daybit-border)] py-12 sm:py-16">
          <h2 className="mb-6 text-2xl font-semibold tracking-tight sm:mb-8 sm:text-3xl">A clearer view of your habits</h2>
          <div className="grid gap-3.5 sm:grid-cols-2">
            {features.map(({ icon: Icon, title, detail }) => (
              <article key={title} className="daybit-panel flex gap-4 p-5 sm:p-6">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--daybit-subtle)] text-amber-800 dark:text-amber-300">
                  <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1.5 max-w-[46ch] text-sm leading-relaxed text-[var(--daybit-muted)]">{detail}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="faq" className="grid scroll-mt-24 gap-4 border-t border-[var(--daybit-border)] py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Frequently asked questions</h2>
          <div className="divide-y divide-[var(--daybit-border)] border-y border-[var(--daybit-border)]">
            {faq.map(([question, answer], index) => (
              <div key={question}>
                <h3>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-4 rounded-md py-4 text-left text-sm font-semibold sm:text-base"
                    aria-expanded={openFaq === index}
                    aria-controls={`daybit-faq-${index}`}
                    onClick={() => setOpenFaq((current) => current === index ? null : index)}
                  >
                    {question}
                    <Plus size={17} className={`shrink-0 text-[var(--daybit-muted)] ${openFaq === index ? 'rotate-45' : ''}`} aria-hidden="true" />
                  </button>
                </h3>
                <p id={`daybit-faq-${index}`} hidden={openFaq !== index} className="max-w-[65ch] pb-5 text-sm leading-relaxed text-[var(--daybit-muted)]">{answer}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="daybit-panel mb-12 flex flex-wrap items-center justify-between gap-6 p-6 sm:mb-16 sm:p-10">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Start with one habit</h2>
            <p className="mt-2 max-w-[48ch] text-sm leading-relaxed text-[var(--daybit-muted)] sm:text-base">Pick something you want to do more often and make your first check-in today.</p>
          </div>
          <button type="button" onClick={onStartApp} className="daybit-primary min-h-11 gap-2 px-5">Start tracking <ArrowRight size={16} aria-hidden="true" /></button>
        </section>
      </main>
      <footer className="border-t border-[var(--daybit-border)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-5 px-4 py-6 sm:px-8">
          <DaybitBrand compact />
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[var(--daybit-muted)]">
            {links.map(({ id, label }) => <a key={id} className="hover:text-[var(--daybit-text)]" href={`#${id}`}>{label}</a>)}
            {onOpenAuth && <button type="button" onClick={onOpenAuth} className="hover:text-[var(--daybit-text)]">Sign In to Sync</button>}
            <a href="/privacy" className="hover:text-[var(--daybit-text)]">Privacy Policy</a>
            <a href="/terms" className="hover:text-[var(--daybit-text)]">Terms</a>
            <a href="#landing-top" className="hover:text-[var(--daybit-text)]">Back to top</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
