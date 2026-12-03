import { shortcutPath, shortcutTab } from './lib/appShortcuts';
import { applyPWAUpdate, usePWAUpdateReady } from './serviceWorkerRegistration';
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Habit, HabitCategory } from './types/habit';
import { getCalendarDay, getDaysForMonth, getMonthName, localDateKey } from './utils/dateUtils';
import { calculateHabitStreak, calculateMonthlyAnalytics } from './utils/habitAnalytics';
import { Header } from './components/Header';
import { HabitStats } from './components/HabitStats';
import { HabitGrid } from './components/HabitGrid';
import { AddHabitModal } from './components/AddHabitModal';
import { EditHabitModal } from './components/EditHabitModal';
import { AuthModal } from './components/AuthModal';
import GreetingBanner from './components/GreetingBanner';
import { Sparkles, FileSpreadsheet, ShieldCheck, Loader2, AlertCircle, X } from 'lucide-react';
import HabitChart from './components/HabitChart';
import { SetupScreen } from './components/SetupScreen';
import { LandingPage } from './components/LandingPage';
import { MobileBottomBar } from './components/MobileBottomBar';
import { PWAInstallModal } from './components/PWAInstallModal';
import { usePWAInstall } from './hooks/usePWAInstall';
import { readOfflineHabitProfile, saveHabitProfile } from './lib/habitProfile';
import type { HabitProfile } from './lib/habitProfile';
import { useTheme } from './hooks/useTheme';
import { supabase, signOut } from './lib/supabase';
import { applyOperation } from './lib/habitSync';
import { downloadLegacyBackup, GUEST_STORAGE_KEY, LEGACY_STORAGE_KEYS, readGuestWorkspace } from './lib/guestHabits';
import { useHabitSync } from './hooks/useHabitSync';

const SETUP_STORAGE_KEY = 'daybit_setup_complete_v1';
const LANDING_SEEN_KEY = 'daybit_landing_seen_v1';

export default function App() {
  // ── Theme State ──
  const { theme, toggleTheme } = useTheme();

  // ── Authentication & Cloud Sync States ──
  const [user, setUser] = useState<HabitProfile | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [recoveryError, setRecoveryError] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutNotice, setSignOutNotice] = useState<string>();
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [launchTab] = useState(() => shortcutTab(window.location.search));
  const [mobileTab, setMobileTab] = useState(launchTab ?? 'today');
  const updateReady = usePWAUpdateReady();
  const [applyingUpdate, setApplyingUpdate] = useState(false);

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
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const hasHash = window.location.hash.includes('access_token') || window.location.hash.includes('refresh_token');
      const hasCode = window.location.search.includes('code=');
      return hasHash || hasCode;
    }
    return false;
  });
  const [authBannerError, setAuthBannerError] = useState<string | null>(null);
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

  const [guest, setGuest] = useState(readGuestWorkspace);
  const storedGuest = useRef(guest);
  const cloud = useHabitSync(user?.id);
  const habits = user ? cloud.habits : guest.habits;

  // Category filter state
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [isReorderMode, setIsReorderMode] = useState(false);

  useEffect(() => {
    if (guest === storedGuest.current) return;
    try {
      localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(guest));
      storedGuest.current = guest;
    } catch {
      setAuthBannerError('Guest changes could not be saved on this browser.');
    }
  }, [guest]);

  useEffect(() => {
    function onGuestStorage(event: StorageEvent) {
      if (event.key !== GUEST_STORAGE_KEY || event.newValue === null) return;
      const workspace = readGuestWorkspace();
      storedGuest.current = workspace;
      setGuest(workspace);
    }
    window.addEventListener('storage', onGuestStorage);
    return () => window.removeEventListener('storage', onGuestStorage);
  }, []);

  useEffect(() => {
    setEditingHabit(null);
    setIsAddModalOpen(false);
    setIsReorderMode(false);
    setSelectedCategory('all');
    setRecoveryError(false);
    if (user?.id) {
      setSignOutNotice(undefined);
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

  // Subscribe to Supabase auth changes and handle OAuth return
  useEffect(() => {
    // Check for error parameters in URL (from OAuth cancellation or misconfiguration)
    if (typeof window !== 'undefined') {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const queryParams = new URLSearchParams(window.location.search);
      const errorDesc =
        hashParams.get('error_description') ||
        queryParams.get('error_description') ||
        hashParams.get('error') ||
        queryParams.get('error');

      if (errorDesc) {
        console.error('OAuth return error:', errorDesc);
        setAuthBannerError(errorDesc);
        // Clean URL so the error param is not stuck on subsequent reloads
        window.history.replaceState({}, document.title, shortcutPath(window.location.pathname, window.location.search));
        setIsAuthChecking(false);
      }
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSessionReady(true);
      setIsAuthChecking(false);
      const offlineProfile = event === 'INITIAL_SESSION' && !navigator.onLine
        ? readOfflineHabitProfile()
        : null;
      const currentUser = session?.user ?? offlineProfile;
      if (session?.user) saveHabitProfile(session.user);
      else if (event === 'SIGNED_OUT') saveHabitProfile(null);
      setUser(currentUser);
      if (currentUser) {
        setIsSetupComplete(true);
        try {
          localStorage.setItem(SETUP_STORAGE_KEY, 'true');
        } catch {
          // The session still provides access to the tracker.
        }
      }

      if (event === 'SIGNED_IN' && (window.location.hash || window.location.search.includes('code='))) {
        window.history.replaceState({}, document.title, shortcutPath(window.location.pathname, window.location.search));
      }
    });

    return () => subscription.unsubscribe();
  }, []);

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

  const todayDay = useMemo(() => getCalendarDay(todayDate), [todayDate]);
  const todayMonthDays = useMemo(
    () => getDaysForMonth(todayDate.getFullYear(), todayDate.getMonth(), todayDate),
    [todayDate],
  );
  const analytics = useMemo(() => calculateMonthlyAnalytics(days, filteredHabits), [days, filteredHabits]);
  const todayMonthAnalytics = useMemo(
    () => days.some((day) => day.isToday) ? analytics : calculateMonthlyAnalytics(todayMonthDays, filteredHabits),
    [days, analytics, todayMonthDays, filteredHabits],
  );
  const todayProgress = todayMonthAnalytics.daily[todayDay.dayNumber - 1];
  const streaks = useMemo(
    () => new Map(filteredHabits.map((habit) => [habit.id, calculateHabitStreak(habit, todayDate)])),
    [filteredHabits, todayDate],
  );
  const bestStreak = Math.max(0, ...Array.from(streaks.values(), ({ longest }) => longest));
  const gridAnalytics = { analytics, todayDay, todayMonthAnalytics, todayMonthDays, streaks };

  // Handlers
  const handleToggleHabit = async (habitId: string, dateStr: string): Promise<boolean> => {
    function build(list: Habit[]) {
      const habit = list.find((item) => item.id === habitId);
      return habit ? {
        kind: 'checkin' as const,
        habitId,
        date: dateStr,
        completed: !habit.completions[dateStr],
      } : undefined;
    }

    if (user) return (await cloud.enqueue(build)) ?? false;
    setGuest((current) => {
      const operation = build(current.habits);
      return operation ? { ...current, habits: applyOperation(current.habits, operation) } : current;
    });
    return true;
  };

  const handleAddHabit = (newHabitData: Omit<Habit, 'id' | 'createdAt' | 'completions'>) => {
    const operation = {
      kind: 'create' as const,
      habit: {
        ...newHabitData,
        id: `habit_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        createdAt: new Date().toISOString(),
      },
    };
    if (user) cloud.enqueue(() => operation);
    else setGuest((current) => ({ ...current, habits: applyOperation(current.habits, operation) }));
  };

  const handleDeleteHabit = (habitId: string) => {
    const operation = { kind: 'delete' as const, habitId };
    if (user) cloud.enqueue(() => operation);
    else setGuest((current) => ({ ...current, habits: applyOperation(current.habits, operation) }));
  };

  const handleEditHabit = ({ completions: _completions, ...habit }: Habit) => {
    const operation = { kind: 'edit' as const, habitId: habit.id, habit };
    if (user) cloud.enqueue(() => operation);
    else setGuest((current) => ({ ...current, habits: applyOperation(current.habits, operation) }));
  };

  const handleReorderHabits = (reorderedHabits: Habit[]) => {
    if (selectedCategory !== 'all') {
      let index = 0;
      reorderedHabits = habits.map((habit) =>
        habit.category === selectedCategory ? reorderedHabits[index++] : habit,
      );
    }
    const order = reorderedHabits.map((habit) => habit.id);
    if (user) cloud.reorder(order);
    else setGuest((current) => {
      const positions = new Map(order.map((id, index) => [id, index]));
      return {
        ...current,
        habits: [...current.habits].sort(
          (a, b) => (positions.get(a.id) ?? Infinity) - (positions.get(b.id) ?? Infinity),
        ),
      };
    });
  };

  const pending = cloud.state?.pending.some((entry) => entry.operation.kind !== 'initialize');

  const handleSignOut = async () => {
    if (isSigningOut) return;
    if (pending && !window.confirm('Sign out of this browser? Unsynced changes will stay here and resume syncing when you sign back into this account.')) return;

    setIsSigningOut(true);
    try {
      await signOut();
      saveHabitProfile(null);
      setUser(null);
      setSignOutNotice('Signed out of this browser. You are now in your guest workspace.');
    } catch {
      setAuthBannerError('Could not sign out. Reconnect and try again.');
    } finally {
      setIsSigningOut(false);
    }
  };

  const handleGuestImport = async () => {
    if (!user || guest.habits.length === 0) return;
    const account = user.email || user.user_metadata?.full_name || 'this account';
    const message = guest.legacySource
      ? `Copy these older habits to ${account}? Continue only if the habits belong to you. Existing account habits will be kept.`
      : `Copy your guest habits and check-ins to ${account}? Existing account habits and the guest copy will be kept.`;
    if (window.confirm(message)) await cloud.importGuest(guest.habits);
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

  const handleSaveSetupHabits = (newHabits: Habit[]) => {
    setGuest((current) => ({ ...current, habits: newHabits }));
  };

  const syncMessage = cloud.error ?? (pending && !cloud.syncing
    ? 'Changes are saved on this device and will sync when connected.'
    : cloud.offline ? 'Offline. Showing habits saved on this device.' : undefined);
  const canRecoverLegacy = guest.legacySource;
  const canImportGuest = Boolean(user && cloud.state && guest.habits.length && !cloud.state.guestImportRequested);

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
      <>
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
        <AuthModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
        />
      </>
    );
  }

  // Show Setup / Onboarding screen strictly for first-time users
  if (!isSetupComplete && !user) {
    return (
      <SetupScreen
        theme={theme}
        onToggleTheme={toggleTheme}
        currentHabits={habits}
        onSaveHabits={handleSaveSetupHabits}
        onComplete={handleSetupComplete}
        initialError={authBannerError}
      />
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
        onOpenAddModal={() => setIsAddModalOpen(true)}
        bestStreak={bestStreak}
        user={user}
        isSyncing={cloud.syncing}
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
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-[1700px] w-full mx-auto px-3 sm:px-6 py-3 sm:py-5 pb-24 sm:pb-6 space-y-4 sm:space-y-5 animate-fade-in">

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
        <div className="sm:hidden space-y-3.5">
          {/* Today Tab: The focused daily ritual */}
          {mobileTab === 'today' && (
            <div className="space-y-3 animate-fade-in">
              {user && <GreetingBanner user={user} />}
              <HabitGrid
                habits={filteredHabits}
                days={days}
                {...gridAnalytics}
                onToggleHabit={handleToggleHabit}
                onEditHabit={(habit) => setEditingHabit(habit)}
                onDeleteHabit={handleDeleteHabit}
                onReorderHabits={handleReorderHabits}
                isReorderMode={isReorderMode}
                onExitReorderMode={() => setIsReorderMode(false)}
                categories={categories}
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
                onOpenAddModal={() => setIsAddModalOpen(true)}
                activeView="today"
                onViewChange={(view) => setMobileTab(view === 'today' ? 'today' : 'grid')}
              />
            </div>
          )}

          {/* Grid / Month Tab: The monthly streak matrix & spreadsheet */}
          {mobileTab === 'grid' && (
            <div className="space-y-3 animate-fade-in">
              <HabitGrid
                habits={filteredHabits}
                days={days}
                {...gridAnalytics}
                onToggleHabit={handleToggleHabit}
                onEditHabit={(habit) => setEditingHabit(habit)}
                onDeleteHabit={handleDeleteHabit}
                onReorderHabits={handleReorderHabits}
                isReorderMode={isReorderMode}
                onExitReorderMode={() => setIsReorderMode(false)}
                categories={categories}
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
                onOpenAddModal={() => setIsAddModalOpen(true)}
                activeView="grid"
                onViewChange={(view) => setMobileTab(view === 'today' ? 'today' : 'grid')}
              />
            </div>
          )}

          {/* Stats Tab: High-impact monthly analytics & charts */}
          {mobileTab === 'stats' && (
            <div className="space-y-3.5 animate-fade-in">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-xs shadow-emerald-500/50" />
                  <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
                    Monthly Performance
                  </h3>
                </div>
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full border border-slate-200/60 dark:border-slate-700/60">
                  {monthName} {currentDate.getFullYear()}
                </span>
              </div>

              {/* 4 KPI Cards */}
              <HabitStats summary={analytics.summary} monthName={monthName} />

              {/* Analytics Line & Bar Charts */}
              <HabitChart analytics={analytics} habits={filteredHabits} />

              {/* Sync Status Badge */}
              <div className="bg-white dark:bg-[#0f1422] rounded-xl p-3 border border-slate-200/90 dark:border-slate-800/90 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2 shadow-2xs">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="leading-tight">
                    {user ? (syncMessage ?? 'Cloud & Local sync active') : 'Local storage auto-saved'}
                  </span>
                </div>
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                  Secured
                </span>
              </div>
            </div>
          )}
        </div>

        {/* ─────────────────────────────────────────────────────────────
            DESKTOP FULL DASHBOARD (>= sm: rich spreadsheet + stats)
        ───────────────────────────────────────────────────────────── */}
        <div className="hidden sm:block space-y-5">
          {/* Personalized Greeting Banner — only shown when logged in */}
          {user && <GreetingBanner user={user} />}

          {/* Interactive Spreadsheet Habit Grid (Centerpiece / Main action) */}
          <HabitGrid
            habits={filteredHabits}
            days={days}
            {...gridAnalytics}
            initialView={launchTab === 'today' || launchTab === 'grid' ? launchTab : undefined}
            onToggleHabit={handleToggleHabit}
            onEditHabit={(habit) => setEditingHabit(habit)}
            onDeleteHabit={handleDeleteHabit}
            onReorderHabits={handleReorderHabits}
            isReorderMode={isReorderMode}
            onExitReorderMode={() => setIsReorderMode(false)}
            categories={categories}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            onOpenAddModal={() => setIsAddModalOpen(true)}
          />

          {/* Unified Monthly Analysis & Performance Section */}
          <div id="analytics-section" className="space-y-4 pt-2">
            <div className="flex items-center gap-2 px-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-xs shadow-emerald-500/50" />
              <h3 className="text-sm sm:text-base font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
                Monthly Analytics & Performance
              </h3>
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full border border-slate-200/60 dark:border-slate-700/60">
                {monthName}
              </span>
            </div>

            {/* 4 Unified KPI Performance Cards */}
            <HabitStats summary={analytics.summary} monthName={monthName} />

            {/* Analytics Line & Bar Charts */}
            <HabitChart analytics={analytics} habits={filteredHabits} />
          </div>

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
            <div className="flex items-center gap-3 text-slate-400 dark:text-slate-500">
              <span className="flex items-center gap-1">
                <FileSpreadsheet className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                Monthly Tracker
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                Live Streak Tracking
              </span>
            </div>
          </div>
        </div>
      </main>

      {/* Native Mobile Bottom Navigation Bar (Thumb-friendly on phone) */}
      <MobileBottomBar
        activeTab={mobileTab}
        onTabChange={(tab) => {
          setMobileTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenAddModal={() => setIsAddModalOpen(true)}
        todayCompletedCount={todayProgress.count}
        totalHabitsCount={todayProgress.eligible}
      />

      {/* Modal for Creating New Habit */}
      <AddHabitModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAddHabit={handleAddHabit}
        daysInMonth={days.length}
      />

      {/* Modal for Editing Existing Habit */}
      <EditHabitModal
        isOpen={Boolean(editingHabit)}
        habit={editingHabit}
        onClose={() => setEditingHabit(null)}
        onSaveHabit={handleEditHabit}
        daysInMonth={days.length}
      />

      {/* Modal for User Sign In / Sign Up */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthSuccess={() => setIsAuthModalOpen(false)}
      />

      {/* Modal for Installing App / Home Screen Guidance (PWA) */}
      <PWAInstallModal
        isOpen={isIOSModalOpen}
        onClose={() => setIsIOSModalOpen(false)}
        isIOS={isIOS}
        onInstall={promptInstall}
        canDirectInstall={canDirectInstall}
      />
    </div>
  );
}
