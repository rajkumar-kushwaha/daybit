import { shortcutPath, shortcutTab } from './lib/appShortcuts';
import { applyPWAUpdate, usePWAUpdateReady } from './serviceWorkerRegistration';
import { useState, useEffect, useMemo, useCallback, lazy, Suspense } from 'react';
import { Habit, HabitCategory } from './types/habit';
import { getCalendarDay, getDaysForMonth, getMonthName, localDateKey } from './utils/dateUtils';
import { calculateHabitStreak, calculateMonthlyAnalytics } from './utils/habitAnalytics';
import { Header } from './components/Header';
import { TrackerAnalytics } from './components/TrackerAnalytics';
import { TrackerDialog } from './components/TrackerDialog';
import { HabitExportControls } from './components/HabitExportControls';
import { useDaybitActivity } from './hooks/useDaybitActivity';
import { useDailyReminder } from './hooks/useDailyReminder';
import type { HabitExportFormat } from './utils/habitExport';
import { downloadHabitExport } from './utils/habitExport';
import GreetingBanner from './components/GreetingBanner';
import { ShieldCheck, Loader2, AlertCircle, X } from 'lucide-react';
import { MobileBottomBar } from './components/MobileBottomBar';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useTheme } from './hooks/useTheme';
import { downloadLegacyBackup, GUEST_STORAGE_KEY, LEGACY_STORAGE_KEYS } from './lib/guestHabits';
import { useHabitWorkspace } from './hooks/useHabitWorkspace';

import { useDesktopLayout } from './hooks/useDesktopLayout';

const HabitGrid = lazy(() => import('./components/HabitGrid').then((module) => ({ default: module.HabitGrid })));
const AddHabitModal = lazy(() => import('./components/AddHabitModal').then((module) => ({ default: module.AddHabitModal })));
const EditHabitModal = lazy(() => import('./components/EditHabitModal').then((module) => ({ default: module.EditHabitModal })));
const AuthModal = lazy(() => import('./components/AuthModal').then((module) => ({ default: module.AuthModal })));
const SetupScreen = lazy(() => import('./components/SetupScreen').then((module) => ({ default: module.SetupScreen })));
const LandingPage = lazy(() => import('./components/LandingPage').then((module) => ({ default: module.LandingPage })));
const PWAInstallModal = lazy(() => import('./components/PWAInstallModal').then((module) => ({ default: module.PWAInstallModal })));

const Settings = lazy(() => import('./components/Settings').then((module) => ({ default: module.Settings })));

const trackerFallback = <div className="min-h-48" role="status">Loading tracker…</div>;
const pageFallback = <div className="p-6 text-center" role="status">Loading DAYBIT…</div>;

const SETUP_STORAGE_KEY = 'daybit_setup_complete_v1';
const LANDING_SEEN_KEY = 'daybit_landing_seen_v1';

export default function App() {
  // ── Theme State ──
  const { theme, setTheme, toggleTheme } = useTheme();

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [launchTab] = useState(() => shortcutTab(window.location.search));
  const desktop = useDesktopLayout();
  const [mobileTab, setMobileTab] = useState(launchTab ?? 'today');
  const updateReady = usePWAUpdateReady();
  const [applyingUpdate, setApplyingUpdate] = useState(false);
  const [dialog, setDialog] = useState<'focus' | 'export' | 'settings' | null>(null);

  // ── PWA Installation Hook ──
  const {
    isStandalone,
    isIOS,
    canDirectInstall,
    promptInstall,
    isIOSModalOpen,
    setIsIOSModalOpen,
  } = usePWAInstall();

  // Dynamic Window Title: Clean "Daybit" in installed standalone app, tagline in web browser
  useEffect(() => {
    if (isStandalone) {
      document.title = 'Daybit';
    } else {
      document.title = 'Daybit — Build Better Habits';
    }
  }, [isStandalone]);
  const [isSetupComplete, setIsSetupComplete] = useState<boolean>(() => {
    try {
      // Allow testing onboarding by appending ?setup=true, ?fresh=true, or ?onboarding=true to URL
      if (typeof window !== 'undefined') {
        const search = window.location.search;
        if (search.includes('setup=true') || search.includes('fresh=true') || search.includes('onboarding=true')) {
          localStorage.removeItem(SETUP_STORAGE_KEY);
          return false;
        }
      }

      if (localStorage.getItem(SETUP_STORAGE_KEY) === 'true') {
        return true;
      }
      // If user already has stored habits from a prior visit, they are not a first-time user
      if ([GUEST_STORAGE_KEY, ...LEGACY_STORAGE_KEYS].some((key) => localStorage.getItem(key))) {
        localStorage.setItem(SETUP_STORAGE_KEY, 'true');
        return true;
      }
      return false;
    } catch {
      return false;
    }
  });

  // ── Landing / Intro Page State ──
  const [showLandingPage, setShowLandingPage] = useState<boolean>(() => {
    try {
      if (typeof window !== 'undefined') {
        const search = window.location.search;
        const hash = window.location.hash;
        if (
          search.includes('intro=true') ||
          search.includes('landing=true') ||
          hash.includes('intro') ||
          hash.includes('landing')
        ) {
          return true;
        }
        // First-time visitor who has never seen the landing page and has no saved habits
        const hasSeenLanding = localStorage.getItem(LANDING_SEEN_KEY) === 'true';
        const hasExistingHabits = Boolean(
          [GUEST_STORAGE_KEY, ...LEGACY_STORAGE_KEYS].some((key) => localStorage.getItem(key))
        );
        const hasCompletedSetup = localStorage.getItem(SETUP_STORAGE_KEY) === 'true';

        if (!hasSeenLanding && !hasExistingHabits && !hasCompletedSetup) {
          return true;
        }
      }
      return false;
    } catch {
      return false;
    }
  });

  // ── Current real date — synced to today and auto-refreshed at midnight ──
  const [todayDate, setTodayDate] = useState<Date>(() => {
    const now = new Date();
    // Normalise to midnight local time so comparisons are day-accurate
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  });

  // Navigation month state — starts at the real current month
  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());

  // An installed app can sleep through midnight. Refresh its calendar on resume.
  useEffect(() => {
    let previous = new Date();
    let timer: ReturnType<typeof setTimeout>;

    function refreshCalendar() {
      clearTimeout(timer);
      const now = new Date();
      if (localDateKey(previous) !== localDateKey(now)) {
        const previousMonth = previous.getMonth();
        const previousYear = previous.getFullYear();
        setTodayDate(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
        setCurrentDate((selected) =>
          selected.getMonth() === previousMonth && selected.getFullYear() === previousYear ? now : selected,
        );
      }
      previous = now;
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = setTimeout(refreshCalendar, midnight.getTime() - now.getTime() + 100);
    }

    refreshCalendar();
    window.addEventListener('focus', refreshCalendar);
    document.addEventListener('visibilitychange', refreshCalendar);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', refreshCalendar);
      document.removeEventListener('visibilitychange', refreshCalendar);
    };
  }, []);

  // Calendar days for the currently selected month.
  // We pass todayDate (state) so getDaysForMonth uses the authoritative today
  // and re-runs whenever todayDate changes (e.g. at midnight).
  const days = useMemo(() => {
    return getDaysForMonth(currentDate.getFullYear(), currentDate.getMonth(), todayDate);
  }, [currentDate, todayDate]);

  // Category filter state
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [hasOpenedAddModal, setHasOpenedAddModal] = useState(false);
  const openAddModal = () => {
    setHasOpenedAddModal(true);
    setIsAddModalOpen(true);
  };
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [isReorderMode, setIsReorderMode] = useState(false);
  const [recoveryError, setRecoveryError] = useState(false);
  const onAccountReady = useCallback(() => {
    setIsSetupComplete(true);
    try {
      localStorage.setItem(SETUP_STORAGE_KEY, 'true');
    } catch {
      // The session still provides access to the tracker.
    }
  }, []);
  const {
    user, sessionReady, isAuthChecking, authBannerError, setAuthBannerError,
    habits, guest, cloud, syncMessage, canRecoverLegacy, canImportGuest,
    signOutNotice, setSignOutNotice, handleSignOut, handleGuestImport,
    handleToggleHabit, handleAddHabit, handleDeleteHabit, handleEditHabit, handleReorderHabits,
    handleSaveSetupHabits, deleteGuestData, deleteCloudData, deleteAccount,
  } = useHabitWorkspace(onAccountReady);

  useEffect(() => {
    setEditingHabit(null);
    setIsAddModalOpen(false);
    setIsReorderMode(false);
    setSelectedCategory('all');
    setRecoveryError(false);
    setDialog(null);
    if (user?.id) {
      setIsAuthModalOpen(false);
    }
  }, [user?.id]);

  const handleSetupComplete = useCallback(() => {
    setIsSetupComplete(true);
    try {
      localStorage.setItem(SETUP_STORAGE_KEY, 'true');
    } catch (e) {
      console.warn('Failed to save setup completion:', e);
    }
    // Clean ?setup=true from URL if present
    if (typeof window !== 'undefined' && window.location.search.includes('setup=')) {
      window.history.replaceState({}, document.title, shortcutPath(window.location.pathname, window.location.search));
    }
  }, []);

  useEffect(() => {
    if (launchTab !== 'stats' || showLandingPage || !isSetupComplete || !sessionReady || isAuthChecking) return;
    if (window.matchMedia('(min-width: 640px)').matches) {
      document.getElementById('analytics-section')?.scrollIntoView();
    }
  }, [launchTab, showLandingPage, isSetupComplete, sessionReady, isAuthChecking]);

  // Categories list derived from habits
  const categories = useMemo(() => {
    const defaultCats: HabitCategory[] = ['Health', 'Fitness', 'Productivity', 'Learning', 'Mindfulness', 'Lifestyle'];
    const usedCats = Array.from(new Set(habits.map((h) => h.category)));
    return Array.from(new Set([...defaultCats, ...usedCats])) as HabitCategory[];
  }, [habits]);

  // Filtered habits by selected category
  const filteredHabits = useMemo(() => {
    if (selectedCategory === 'all') return habits;
    return habits.filter((habit) => habit.category === selectedCategory);
  }, [habits, selectedCategory]);

  const recordActivity = useDaybitActivity(user?.id, sessionReady && !isAuthChecking && !showLandingPage);
  const todayDay = useMemo(() => getCalendarDay(todayDate), [todayDate]);
  const reminder = useDailyReminder(user?.id, sessionReady && !isAuthChecking && isSetupComplete && !showLandingPage &&
    habits.some((habit) => !habit.completions[todayDay.dateStr]));
  const todayMonthDays = useMemo(
    () => getDaysForMonth(todayDate.getFullYear(), todayDate.getMonth(), todayDate),
    [todayDate],
  );
  const analytics = useMemo(() => calculateMonthlyAnalytics(days, filteredHabits), [days, filteredHabits]);
  const todayMonthAnalytics = useMemo(
    () => days.some((day) => day.isToday) ? analytics : calculateMonthlyAnalytics(todayMonthDays, filteredHabits),
    [days, analytics, todayMonthDays, filteredHabits],
  );
  const streaks = useMemo(
    () => new Map(filteredHabits.map((habit) => [habit.id, calculateHabitStreak(habit, todayDate)])),
    [filteredHabits, todayDate],
  );
  const bestStreak = Math.max(0, ...Array.from(streaks.values(), ({ longest }) => longest));
  const gridProps = {
    habits: filteredHabits, days, analytics, todayDay, todayMonthAnalytics, todayMonthDays, streaks,
    onToggleHabit: handleToggleHabit,
    onEditHabit: setEditingHabit,
    onDeleteHabit: handleDeleteHabit,
    onReorderHabits: handleReorderHabits,
    isReorderMode,
    onExitReorderMode: () => setIsReorderMode(false),
    categories,
    selectedCategory,
    onSelectCategory: setSelectedCategory,
    onOpenAddModal: openAddModal,
  };

  const handlePrevMonth = () => {
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleJumpToCurrentMonth = () => {
    setCurrentDate(new Date());
  };

  const monthName = getMonthName(currentDate.getMonth());
  const analyticsProps = {
    month: monthName,
    year: currentDate.getFullYear(),
    analytics, habits, filteredHabits, today: todayDate, recordActivity,
  };

  const canExport = !user || Boolean(cloud.state?.revision);
  const exportHabits = (format: HabitExportFormat) => {
    downloadHabitExport(habits, format, todayDay.dateStr);
    recordActivity('data_export');
  };
  const pendingCount = cloud.state?.pending.filter((entry) => entry.operation.kind !== 'initialize').length ?? 0;
  const accountStatus = !user ? 'Guest mode'
    : cloud.offline ? 'Offline'
    : syncMessage ? 'Sync pending'
    : cloud.syncing || !cloud.state?.revision ? 'Syncing'
    : 'Synced';
  const settingsSyncStatus = !user ? 'Habits are saved locally in this browser.'
    : syncMessage ?? (accountStatus === 'Synced' ? 'Habits are synced on this device.' : 'Connecting to Daybit Cloud.');
  const reminderNotice = reminder.due && (
    <div role="status" className="daybit-panel mb-3 flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
      <span>Time to check in on today’s habits.</span>
      <button type="button" className="daybit-quiet min-h-8" onClick={reminder.dismiss}>Dismiss reminder</button>
    </div>
  );
  const closeTrackerDialog = () => {
    setDialog(null);
    requestAnimationFrame(() => {
      const label = dialog === 'settings' ? 'Open account settings' : 'More Options';
      const triggers = document.querySelectorAll<HTMLButtonElement>(`button[aria-label="${label}"]`);
      Array.from(triggers).find((button) => button.offsetWidth > 0)?.focus();
    });
  };


  // Show smooth loading state while completing OAuth token exchange
  if (isAuthChecking || !sessionReady) {
    return (
      <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-white dark:bg-[#0b0f19] text-slate-800 dark:text-slate-100 p-4">
        <img src="/icons/flame-emblem.png" alt="Daybit" className="h-14 w-14 object-contain mb-4 animate-pulse drop-shadow-sm block dark:hidden" />
        <img src="/icons/flame-emblem.png" alt="Daybit" className="h-14 w-14 object-contain mb-4 animate-pulse drop-shadow-[0_0_18px_rgba(245,158,11,0.35)] hidden dark:block" />
        <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
          <span>Signing in & syncing your habits...</span>
        </div>
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Connecting to Daybit Cloud</p>
      </div>
    );
  }

  // Show Landing Page on-demand or for first-time visitors
  if (showLandingPage) {
    // Was setup already done before the user navigated to landing?
    const alreadySetup = isSetupComplete || !!user;

    return (
      <Suspense fallback={pageFallback}>
        <LandingPage
          onStartApp={() => {
            localStorage.setItem(LANDING_SEEN_KEY, 'true');
            // Only force setup for genuine first-time users (never completed setup)
            if (!user && !alreadySetup) {
              localStorage.removeItem(SETUP_STORAGE_KEY);
              setIsSetupComplete(false);
            }
            setShowLandingPage(false);
            if (typeof window !== 'undefined' && window.history.replaceState) {
              const url = new URL(window.location.href);
              url.searchParams.delete('intro');
              url.searchParams.delete('landing');
              window.history.replaceState({}, '', shortcutPath(url.pathname, url.search));
            }
          }}
          onOpenAuth={() => {
            setIsAuthModalOpen(true);
          }}
          onBackToApp={
            alreadySetup
              ? () => {
                  setShowLandingPage(false);
                }
              : undefined
          }
        />
        {/* Auth Modal if triggered directly from landing page */}
        {isAuthModalOpen && <AuthModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
        />}
      </Suspense>
    );
  }

  // Show Setup / Onboarding screen strictly for first-time users
  if (!isSetupComplete && !user) {
    return (
      <Suspense fallback={pageFallback}>
        <SetupScreen
          existingHabits={[GUEST_STORAGE_KEY, ...LEGACY_STORAGE_KEYS].some((key) => {
            try { return Boolean(localStorage.getItem(key)); } catch { return false; }
          }) ? habits : []}
          onOpenAuth={() => setIsAuthModalOpen(true)}
          onSaveHabits={handleSaveSetupHabits}
          onComplete={handleSetupComplete}
          initialError={authBannerError}
        />
        {isAuthModalOpen && <AuthModal isOpen onClose={() => setIsAuthModalOpen(false)} />}
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen bg-transparent flex flex-col text-slate-800 dark:text-slate-100">
      {/* OAuth Error Toast if triggered after setup complete */}
      {authBannerError && (
        <div className="sticky top-0 z-50 bg-rose-600 text-white px-4 py-2.5 flex items-center justify-between text-xs sm:text-sm font-medium shadow-md animate-fade-in">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>Google Sign-In note: {authBannerError}</span>
          </div>
          <button
            onClick={() => setAuthBannerError(null)}
            className="p-1 rounded-md hover:bg-rose-700 active:scale-95 transition-all cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Application Header with Integrated Month Navigation */}
      <Header
        currentDate={currentDate}
        todayDate={todayDate}
        onPrevMonth={handlePrevMonth}
        onNextMonth={handleNextMonth}
        onJumpToCurrentMonth={handleJumpToCurrentMonth}
        daysCount={days.length}
        onOpenAddModal={openAddModal}
        bestStreak={bestStreak}
        user={user}
        accountStatus={accountStatus}
        onOpenSettings={() => setDialog('settings')}
        syncWarning={syncMessage}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        onSignOut={handleSignOut}
        theme={theme}
        onToggleTheme={toggleTheme}
        activeMobileTab={mobileTab}
        onPromptInstall={promptInstall}
        isStandalone={isStandalone}
        onToggleReorderMode={() => setIsReorderMode((prev) => !prev)}
        isReorderMode={isReorderMode}
        onOpenLanding={() => setShowLandingPage(true)}
        onOpenFocus={() => { setDialog('focus'); recordActivity('focus_mode'); }}
        onOpenExport={() => setDialog('export')}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-[1700px] w-full mx-auto px-3 sm:px-6 py-3 sm:py-5 pb-[calc(5rem+env(safe-area-inset-bottom,0px))] sm:pb-6 space-y-4 sm:space-y-5 animate-fade-in">

        {reminderNotice}

        {user && (syncMessage || cloud.state?.missingHabit) && (
          <div role="status" className="rounded-xl border border-amber-300 px-3 py-2 text-sm dark:border-amber-800">
            {syncMessage && (
              <div>
                {syncMessage}{' '}
                <button type="button" className="underline" onClick={cloud.retry}>Retry sync</button>
              </div>
            )}
            {cloud.state?.missingHabit && (
              <div>
                A pending change could not be synced because the habit was deleted.{' '}
                <button type="button" className="underline" onClick={cloud.dismissMissing}>Dismiss</button>
              </div>
            )}
          </div>
        )}
        {updateReady && (
          <div role="status" className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700">
            A DAYBIT update is ready.{' '}
            <button type="button" className="underline" disabled={applyingUpdate} onClick={() => {
              setApplyingUpdate(true);
              applyPWAUpdate();
            }}>Reload to update</button>
          </div>
        )}
        {!user && signOutNotice && (
          <div role="status" className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700">
            {signOutNotice}{' '}
            <button type="button" className="underline" onClick={() => setSignOutNotice(undefined)}>Dismiss</button>
          </div>
        )}
        {(canRecoverLegacy || canImportGuest) && (
          <div className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700">
            {canImportGuest && (
              <div>
                {guest.legacySource ? 'Older habits on this browser can be copied to your account.' : 'Copy the habits and check-ins from this browser’s guest workspace to your account.'}{' '}
                <button type="button" className="underline" onClick={handleGuestImport}>Copy to account</button>
              </div>
            )}
            {canRecoverLegacy && (
              <div>
                Older browser data is available as a recovery copy.{' '}
                <button type="button" className="underline" onClick={() => {
                  try {
                    downloadLegacyBackup(guest.habits);
                    setRecoveryError(false);
                  } catch {
                    setRecoveryError(true);
                  }
                }}>Download backup</button>
              </div>
            )}
            {recoveryError && <p role="status">Browser storage is unavailable. The backup could not be opened.</p>}
          </div>
        )}

        {/* ─────────────────────────────────────────────────────────────
            MOBILE-ONLY DEDICATED VIEW (Uncluttered, fast, tab-specific)
        ───────────────────────────────────────────────────────────── */}
        {!desktop && <div className="sm:hidden space-y-3.5">
          {mobileTab !== 'stats' && (
            <div className="space-y-3 animate-fade-in">
              {mobileTab === 'today' && user && <GreetingBanner user={user} />}
              <Suspense fallback={trackerFallback}>
                <HabitGrid
                  {...gridProps}
                  key={mobileTab}
                  activeView={mobileTab}
                  onViewChange={(view) => setMobileTab(view === 'today' ? 'today' : 'grid')}
                />
              </Suspense>
            </div>
          )}

          {/* Stats Tab: High-impact monthly analytics & charts */}
          {mobileTab === 'stats' && (
            <div className="space-y-3.5 animate-fade-in">
              <TrackerAnalytics desktop={false} {...analyticsProps} defer={false} />

              {/* Sync Status Badge */}
              <div className="bg-white dark:bg-[#0f1422] rounded-xl p-3 border border-slate-200/90 dark:border-slate-800/90 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2 shadow-2xs">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="leading-tight">
                    {user ? (syncMessage ?? 'Cloud & Local sync active') : 'Local storage auto-saved'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>}

        {/* ─────────────────────────────────────────────────────────────
            DESKTOP FULL DASHBOARD (>= sm: rich spreadsheet + stats)
        ───────────────────────────────────────────────────────────── */}
        {desktop && <div className="hidden sm:block space-y-5">
          {/* Personalized Greeting Banner — only shown when logged in */}
          {user && <GreetingBanner user={user} />}

          {/* Interactive Spreadsheet Habit Grid (Centerpiece / Main action) */}
          <Suspense fallback={trackerFallback}>
            <HabitGrid {...gridProps} initialView={launchTab === 'today' || launchTab === 'grid' ? launchTab : undefined} />
          </Suspense>

          <TrackerAnalytics desktop {...analyticsProps} defer={launchTab !== 'stats'} />

          {/* Pro-Tips & Footer Notes */}
          <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs transition-colors duration-200">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                <strong className="text-slate-700 dark:text-slate-200">{user ? 'Cloud & Local Auto-Save:' : 'Local Auto-Save:'}</strong>{' '}
                {user
                  ? syncMessage ?? 'Your habits and check-ins are synced to your cloud account and stored locally.'
                  : 'Your habits and check-ins are saved in your browser. Sign in to sync across devices!'}
              </span>
            </div>
          </div>
        </div>}
      </main>

      {/* Native Mobile Bottom Navigation Bar (Thumb-friendly on phone) */}
      <MobileBottomBar
        activeTab={mobileTab}
        onTabChange={(tab) => {
          setMobileTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenAddModal={openAddModal}
      />

      {dialog === 'focus' && (
        <TrackerDialog title="Focus mode" onClose={closeTrackerDialog} fullScreen>
          {reminderNotice}
          {syncMessage && <p role="status" className="mb-3 text-sm text-[var(--daybit-muted)]">{syncMessage}</p>}
          <Suspense fallback={trackerFallback}>
            <HabitGrid {...gridProps} activeView="today" focusMode isReorderMode={false} />
          </Suspense>
        </TrackerDialog>
      )}
      {dialog === 'export' && (
        <TrackerDialog title="Export data" onClose={closeTrackerDialog}>
          <HabitExportControls signedIn={Boolean(user)} ready={canExport} onExport={exportHabits} />
        </TrackerDialog>
      )}
      {dialog === 'settings' && (
        <TrackerDialog title="Settings" onClose={closeTrackerDialog} settings>
          <Suspense fallback={<p className="p-6 text-sm text-[var(--daybit-muted)]" role="status">Loading settings…</p>}>
            <Settings
              user={user}
              theme={theme}
              onThemeChange={setTheme}
              onSignIn={() => {
                setDialog(null);
                setIsAuthModalOpen(true);
              }}
              onSignOut={handleSignOut}
              accountError={authBannerError}
              reminder={reminder.settings}
              reminderError={reminder.error}
              reminderDue={reminder.due}
              onReminderChange={reminder.save}
              installed={isStandalone}
              onInstall={() => {
                setDialog(null);
                void promptInstall();
              }}
              exportReady={canExport}
              onExport={exportHabits}
              syncStatus={settingsSyncStatus}
              pendingCount={pendingCount}
              onRetrySync={cloud.retry}
              offline={cloud.offline || !navigator.onLine}
              onDelete={async (kind, phrase) => {
                if (kind === 'guest') deleteGuestData();
                else if (kind === 'data') await deleteCloudData(phrase);
                else await deleteAccount(phrase);
              }}
            />
          </Suspense>
        </TrackerDialog>
      )}

      <Suspense fallback={null}>
        {/* Modal for Creating New Habit */}
        {hasOpenedAddModal && <AddHabitModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onAddHabit={handleAddHabit}
          daysInMonth={days.length}
        />}

        {/* Modal for Editing Existing Habit */}
        {editingHabit && <EditHabitModal
          isOpen={Boolean(editingHabit)}
          habit={editingHabit}
          onClose={() => setEditingHabit(null)}
          onSaveHabit={handleEditHabit}
          daysInMonth={days.length}
        />}

        {/* Modal for User Sign In / Sign Up */}
        {isAuthModalOpen && <AuthModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
          onAuthSuccess={() => setIsAuthModalOpen(false)}
        />}

        {/* Modal for Installing App / Home Screen Guidance (PWA) */}
        {isIOSModalOpen && <PWAInstallModal
          isOpen={isIOSModalOpen}
          onClose={() => setIsIOSModalOpen(false)}
          isIOS={isIOS}
          onInstall={promptInstall}
          canDirectInstall={canDirectInstall}
        />}
      </Suspense>
    </div>
  );
}
