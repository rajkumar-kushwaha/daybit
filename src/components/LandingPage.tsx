import { useState } from 'react';
import { Activity, ArrowRight, BookOpen, Calendar, Check, Droplet, Flame, Lock, Menu, Plus, Smartphone, X } from 'lucide-react';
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
  { title: 'Pick your habits', detail: 'Choose a starter habit or add one of your own.' },
  { title: 'Check in each day', detail: 'Open Today and mark the habits you completed.' },
  { title: 'Review your month', detail: 'See your check-ins, streaks, and monthly goals in one place.' },
];

const features = [
  { icon: Calendar, title: 'See the whole month', detail: 'Switch between calendar cards and a spreadsheet-style table.' },
  { icon: Flame, title: 'Follow your progress', detail: 'Track streaks, completion rates, and progress toward your goals.' },
  { icon: Lock, title: 'Keep past days locked', detail: 'Use the accountability lock to limit check-ins to today.' },
  { icon: Smartphone, title: 'Track from anywhere', detail: 'Install Daybit for offline use. Sign in with Google if you want to sync devices.' },
];

const faq = [
  ['Is Daybit free?', 'Yes. You can track habits, view your stats, and use Daybit offline for free.'],
  ['Does Daybit work offline?', 'Yes. Once the app finishes installing, you can open it and check in offline. Signed-in changes sync when you reconnect.'],
  ['What is the accountability lock?', 'It limits editing to today. Turn it off in the tracker toolbar if you need to correct a past check-in.'],
  ['Where is my habit data stored?', 'Guest activity stays in this browser. Google sign-in lets you sync your account habits across devices, and you can choose whether to copy your guest habits into the account.'],
  ['How do I install Daybit?', 'On iPhone, open Daybit in Safari and choose Add to Home Screen from the Share menu. On Android, open it in Chrome and choose Install app.'],
  ['Can I rearrange my habits?', 'Choose Reorder Habits from the three-dot menu. Drag a handle, or focus it and use the Up and Down arrow keys.'],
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
              className="flex w-full items-center gap-3 rounded-lg py-3.5 text-left"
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
        <section className="grid items-center gap-9 py-12 sm:py-20 lg:grid-cols-2 lg:gap-16 lg:py-28">
          <div>
            <h1 className="text-4xl font-semibold leading-[1.04] tracking-[-0.06em] sm:text-6xl">
              Build better habits,<br className="hidden sm:block" /> <span className="text-amber-800 dark:text-amber-300">one day at a time.</span>
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-[var(--daybit-muted)] sm:text-lg">Check off today’s habits, see your progress across the month, and keep going offline.</p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button type="button" onClick={onStartApp} className="daybit-primary gap-2">Open Daybit <ArrowRight size={16} aria-hidden="true" /></button>
              {onOpenAuth && <button type="button" onClick={onOpenAuth} className="daybit-secondary">Sign In to Sync</button>}
            </div>
            <p className="mt-4 text-sm text-[var(--daybit-muted)]">Free to use. No account required.</p>
          </div>
          <TrackerPreview />
        </section>

        <section id="how-it-works" className="scroll-mt-24 border-t border-[var(--daybit-border)] py-12 sm:py-16">
          <h2 className="daybit-section-title mb-6">How it works</h2>
          <ol className="grid gap-5 sm:grid-cols-3 sm:gap-6">
            {steps.map(({ title, detail }) => (
              <li key={title} className="border-l-2 border-[var(--daybit-border)] pl-4">
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-[var(--daybit-muted)]">{detail}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="features" className="scroll-mt-24 border-t border-[var(--daybit-border)] py-12 sm:py-16">
          <h2 className="daybit-section-title mb-6">Features</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {features.map(({ icon: Icon, title, detail }) => (
              <article key={title} className="daybit-panel flex gap-4 p-5">
                <Icon className="mt-0.5 shrink-0 text-amber-800 dark:text-amber-300" size={19} aria-hidden="true" />
                <div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[var(--daybit-muted)]">{detail}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="faq" className="scroll-mt-24 border-t border-[var(--daybit-border)] py-12 sm:py-16">
          <h2 className="daybit-section-title mb-5">Frequently asked questions</h2>
          <div className="max-w-3xl divide-y divide-[var(--daybit-border)]">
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
                <p id={`daybit-faq-${index}`} hidden={openFaq !== index} className="pb-4 text-sm leading-relaxed text-[var(--daybit-muted)]">{answer}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="daybit-panel mb-12 flex flex-wrap items-center justify-between gap-5 p-6 sm:mb-16 sm:p-8">
          <h2 className="daybit-section-title">Ready to start tracking?</h2>
          <button type="button" onClick={onStartApp} className="daybit-primary gap-2">Open Daybit <ArrowRight size={16} aria-hidden="true" /></button>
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
