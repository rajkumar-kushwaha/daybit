import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Bell, ChevronLeft, ChevronRight, Cloud, MessageSquare, Moon, ShieldCheck, Smartphone, Sun, SunMoon, UserRound } from 'lucide-react';
import type { HabitProfile } from '../lib/habitProfile';
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '../lib/supportContact';
import type { Theme } from '../hooks/useTheme';
import type { HabitExportFormat } from '../utils/habitExport';
import { HabitExportControls } from './HabitExportControls';
import { PrivacyControls } from './PrivacyControls';
import { FeedbackForm } from './FeedbackForm';
import { SettingsReminders } from './SettingsReminders';

interface SettingsProps {
  user: HabitProfile | null;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  accountError: string | null;
  appleMobile: boolean;
  installed: boolean;
  onInstall: () => void;
  exportReady: boolean;
  onExport: (format: HabitExportFormat) => void;
  syncStatus: string;
  pendingCount: number;
  onRetrySync: () => void;
  offline: boolean;
  onDelete: (kind: 'guest' | 'data' | 'account', phrase: string) => Promise<void>;
}

const sections = {
  account: { label: 'Account', icon: UserRound },
  appearance: { label: 'Appearance', icon: SunMoon },
  reminders: { label: 'Reminders', icon: Bell },
  data: { label: 'Data & Sync', icon: Cloud },
  installation: { label: 'Installation', icon: Smartphone },
  privacy: { label: 'Privacy & Security', icon: ShieldCheck },
  feedback: { label: 'Help & Feedback', icon: MessageSquare },
} as const;

type Section = keyof typeof sections;
const sectionIds = Object.keys(sections) as Section[];
const muted = 'text-sm leading-6 text-[var(--daybit-muted)]';
const desktopQuery = '(min-width: 768px)';

function SettingsSection({ id, active, children }: { id: Section; active: Section; children: ReactNode }) {
  return (
    <section id={`settings-section-${id}`} aria-labelledby={`settings-heading-${id}`} hidden={active !== id}>
      <h3 id={`settings-heading-${id}`} tabIndex={-1} className="mb-6 text-2xl font-semibold tracking-tight md:mb-8 md:text-3xl">
        {sections[id].label}
      </h3>
      {children}
    </section>
  );
}

function AccountProfile({ user, onSignIn, onSignOut }: Pick<SettingsProps, 'user' | 'onSignIn' | 'onSignOut'>) {
  const fullName = user?.user_metadata?.full_name;
  const name = (typeof fullName === 'string' && fullName.trim()) || user?.email?.split('@')[0] || 'Daybit account';
  const initials = name.split(/\s+/u).slice(0, 2).map((word: string) => Array.from(word)[0]).join('').toLocaleUpperCase();

  return (
    <div className="rounded-xl border border-[var(--daybit-border)] p-4 sm:p-5">
      <div className="flex items-start gap-3.5">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[var(--daybit-subtle)] text-base font-semibold text-[var(--daybit-text)] sm:size-14 sm:text-lg" aria-hidden="true">
          {user && (user.email || user.user_metadata?.full_name) ? initials : <UserRound size={22} strokeWidth={1.65} />}
        </span>
        <div className="min-w-0 flex-1">
          <h4 className="break-words text-base font-semibold tracking-tight sm:text-lg">{user ? name : 'Guest workspace'}</h4>
          {user?.email && <p className={`break-words ${muted}`}>{user.email}</p>}
          <p className={`mt-1 inline-flex items-center gap-1.5 text-sm font-medium ${user ? 'text-[var(--daybit-progress)]' : 'text-[var(--daybit-muted)]'}`}>
            <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
            {user ? 'Signed in' : 'Guest mode'}
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--daybit-border)] pt-4">
        <p className={`min-w-0 max-w-[40ch] flex-[1_1_13rem] ${muted}`}>
          {user ? 'Your account keeps your habit history available across devices.' : 'Your habits are saved in this browser. Sign in to use them across devices.'}
        </p>
        <button type="button" onClick={user ? onSignOut : onSignIn} className={`${user ? 'daybit-secondary' : 'daybit-primary'} min-h-11`}>
          {user ? 'Sign Out' : 'Sign In to Sync'}
        </button>
      </div>
    </div>
  );
}

export function Settings({
  user, theme, onThemeChange, onSignIn, onSignOut, accountError,
  appleMobile, installed, onInstall,
  exportReady, onExport, syncStatus, pendingCount, onRetrySync, offline, onDelete,
}: SettingsProps) {
  const [section, setSection] = useState<Section | null>(null);
  const [desktop, setDesktop] = useState(() => window.matchMedia(desktopQuery).matches);
  const active = section ?? 'account';
  const navigation = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const previous = useRef<Section | null>(null);

  useEffect(() => {
    const query = window.matchMedia(desktopQuery);
    const update = () => setDesktop(query.matches);
    query.addEventListener('change', update);
    update();
    return () => query.removeEventListener('change', update);
  }, []);

  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = section;
    if (content.current) content.current.scrollTop = 0;
    if (window.matchMedia(desktopQuery).matches) return;
    if (section) {
      content.current?.querySelector<HTMLElement>(`#settings-heading-${section}`)?.focus({ preventScroll: true });
    } else if (from) {
      navigation.current?.querySelector<HTMLButtonElement>(`[aria-controls="settings-section-${from}"]`)?.focus();
    }
  }, [section]);

  return (
    <div className="grid min-h-0 min-w-0 flex-1 md:grid-cols-[13.5rem_minmax(0,1fr)]">
      <nav
        ref={navigation}
        aria-label="Settings sections"
        className={`${section ? 'hidden md:block' : ''} min-h-0 overflow-y-auto overscroll-contain px-4 pb-safe md:border-r md:border-[var(--daybit-border)] md:bg-[var(--daybit-page)] md:p-3`}
      >
        <ul className="divide-y divide-[var(--daybit-border)] md:space-y-1 md:divide-y-0">
          {sectionIds.map((id) => {
            const { label, icon: Icon } = sections[id];
            return (
              <li key={id}>
                <button
                  type="button"
                  aria-current={desktop && active === id ? 'page' : undefined}
                  aria-controls={`settings-section-${id}`}
                  className="group flex min-h-14 w-full min-w-0 items-center gap-3 rounded-lg px-2.5 text-left text-[15px] font-medium hover:bg-[var(--daybit-subtle)] active:bg-[var(--daybit-subtle)] motion-safe:transition-colors md:min-h-11 md:text-sm md:text-[var(--daybit-muted)] md:aria-[current=page]:bg-[var(--daybit-subtle)] md:aria-[current=page]:font-semibold md:aria-[current=page]:text-[var(--daybit-text)]"
                  onClick={() => setSection(id)}
                >
                  <Icon size={18} strokeWidth={1.7} className="shrink-0 text-[var(--daybit-muted)] md:group-aria-[current=page]:text-[var(--daybit-progress)]" aria-hidden="true" />
                  <span className="min-w-0 flex-1">{label}</span>
                  <ChevronRight size={16} strokeWidth={1.7} className="shrink-0 text-[var(--daybit-muted)] md:hidden" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div ref={content} className={`${section ? '' : 'hidden md:block'} min-h-0 overflow-y-auto overscroll-contain`}>
        <div className="sticky top-0 z-10 border-b border-[var(--daybit-border)] bg-[var(--daybit-panel)] px-3 md:hidden">
          <button type="button" onClick={() => setSection(null)} className="daybit-quiet min-h-11 gap-1 px-1.5 motion-reduce:transition-none">
            <ChevronLeft size={18} strokeWidth={1.8} aria-hidden="true" />
            All settings
          </button>
        </div>
        <div className="mx-auto max-w-3xl px-4 pb-safe pt-6 sm:px-6 md:px-10 md:py-8">
          <SettingsSection id="account" active={active}>
            <AccountProfile user={user} onSignIn={onSignIn} onSignOut={onSignOut} />
            {accountError && <p role="alert" className="mt-3 text-sm text-rose-700 dark:text-rose-300">{accountError}</p>}
          </SettingsSection>

          <SettingsSection id="appearance" active={active}>
            <fieldset>
              <legend className="mb-3 text-sm font-semibold">Theme</legend>
              <div className="inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-[var(--daybit-border)] bg-[var(--daybit-page)] p-1">
                {([{ value: 'light', label: 'Light', icon: Sun }, { value: 'dark', label: 'Dark', icon: Moon }] as const).map(({ value, label, icon: Icon }) => (
                  <label key={value} className="relative cursor-pointer">
                    <input type="radio" name="daybit-appearance" className="peer sr-only" checked={theme === value} onChange={() => onThemeChange(value)} />
                    <span className="flex min-h-11 items-center gap-2 rounded-lg border border-transparent px-3 text-sm font-medium text-[var(--daybit-muted)] hover:text-[var(--daybit-text)] peer-checked:border-[var(--daybit-border)] peer-checked:bg-[var(--daybit-panel)] peer-checked:text-[var(--daybit-text)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--daybit-progress)] motion-safe:transition-colors sm:px-4">
                      <Icon size={17} strokeWidth={1.75} aria-hidden="true" />
                      {label}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </SettingsSection>

          <SettingsSection id="reminders" active={active}>
            <SettingsReminders key={user?.id ?? 'guest'} accountId={user?.id} active={active === 'reminders'} offline={offline} appleMobile={appleMobile} installed={installed} onSignIn={onSignIn} />
          </SettingsSection>

          <SettingsSection id="data" active={active}>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--daybit-border)] pb-5">
              <div className="min-w-0">
                <h4 className="text-base font-semibold tracking-tight">Sync status</h4>
                <p role="status" className={`mt-1 ${muted}`}>{syncStatus}</p>
                {user && pendingCount > 0 && <p className="mt-1 text-sm font-medium">{pendingCount} {pendingCount === 1 ? 'change' : 'changes'} waiting to sync</p>}
              </div>
              {user && <button type="button" className="daybit-secondary min-h-11" onClick={onRetrySync}>Retry sync</button>}
            </div>
            <div className="pt-5 [&_button]:min-h-11">
              <h4 className="mb-1 text-base font-semibold tracking-tight">Data export</h4>
              <HabitExportControls signedIn={Boolean(user)} ready={exportReady} onExport={onExport} />
            </div>
          </SettingsSection>

          <SettingsSection id="installation" active={active}>
            <p className={muted}>{installed ? 'Daybit is installed on this device.' : 'Add Daybit to your home screen for quick access and offline check-ins.'}</p>
            {!installed && <button type="button" className="daybit-secondary mt-4 min-h-11" onClick={onInstall}>Install Daybit</button>}
          </SettingsSection>

          <SettingsSection id="privacy" active={active}>
            <PrivacyControls key={user?.id ?? 'guest'} signedIn={Boolean(user)} accountReady={exportReady} offline={offline} onDelete={onDelete} />
          </SettingsSection>

          <SettingsSection id="feedback" active={active}>
            <p className={`mb-5 ${muted}`}>
              For support or privacy questions, email <a className="font-medium text-[var(--daybit-text)] underline underline-offset-2" href={SUPPORT_MAILTO}>{SUPPORT_EMAIL}</a>. You can email us without signing in.
            </p>
            <FeedbackForm key={user?.id ?? 'guest'} accountId={user?.id} offline={offline} onSignIn={onSignIn} />
          </SettingsSection>
        </div>
      </div>
    </div>
  );
}
