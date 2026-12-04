import { useCallback, useEffect, useRef, useState } from 'react';
import { shortcutPath } from '../lib/appShortcuts';
import { readOfflineHabitProfile, saveHabitProfile } from '../lib/habitProfile';
import type { HabitProfile } from '../lib/habitProfile';
import { mergeHabitOrder } from '../utils/habitOrder';
import { applyOperation } from '../lib/habitSync';
import { GUEST_STORAGE_KEY, LEGACY_STORAGE_KEYS, readGuestWorkspace } from '../lib/guestHabits';
import type { Habit } from '../types/habit';
import { accountSyncStore } from '../lib/habitSyncStore';
import { useHabitSync } from './useHabitSync';

export function useHabitWorkspace(onAccountReady: () => void) {
  const [user, setUser] = useState<HabitProfile | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutNotice, setSignOutNotice] = useState<string>();
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const hasHash = window.location.hash.includes('access_token') || window.location.hash.includes('refresh_token');
      const hasCode = window.location.search.includes('code=');
      return hasHash || hasCode;
    }
    return false;
  });
  const [authBannerError, setAuthBannerError] = useState<string | null>(null);
  const [guest, setGuest] = useState(readGuestWorkspace);
  const storedGuest = useRef(guest);
  const finishAccountDeletion = useCallback((id: string, cleared: boolean) => {
    if (readOfflineHabitProfile()?.id === id) saveHabitProfile(null);
    try {
      localStorage.removeItem(`daybit_reminder_v1:${id}`);
      localStorage.removeItem(`daybit_reminder_v1:${id}:last`);
    } catch {
      cleared = false;
    }
    setUser((current) => current?.id === id ? null : current);
    setSignOutNotice(cleared
      ? 'Your Daybit account was deleted.'
      : 'Your Daybit account was deleted. Clear this browser’s site data to remove a remaining local copy.');
    void import('../lib/supabase').then(async ({ supabase, signOut }) => {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user.id === id) await signOut();
    }).catch(() => { /* The deleted account cannot use any Daybit cloud endpoints. */ });
  }, []);
  const cloud = useHabitSync(user?.id, finishAccountDeletion);
  useEffect(() => {
    if (user?.id) setSignOutNotice(undefined);
  }, [user?.id]);
  const habits = user ? cloud.habits : guest.habits;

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
        setAuthBannerError(errorDesc);
        // Clean URL so the error param is not stuck on subsequent reloads
        window.history.replaceState({}, document.title, shortcutPath(window.location.pathname, window.location.search));
        setIsAuthChecking(false);
      }
    }

    let active = true;
    let unsubscribe: (() => void) | undefined;
    void import('../lib/supabase').then(({ supabase }) => {
      if (!active) return;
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
        if (currentUser) onAccountReady();

        if (event === 'SIGNED_IN' && (window.location.hash || window.location.search.includes('code='))) {
          window.history.replaceState({}, document.title, shortcutPath(window.location.pathname, window.location.search));
        }
      });

      unsubscribe = () => subscription.unsubscribe();
    }).catch(() => {
      if (!active) return;
      if (!navigator.onLine) setUser(readOfflineHabitProfile());
      setAuthBannerError('Cloud sign-in is unavailable. You can still use DAYBIT on this device.');
      setSessionReady(true);
      setIsAuthChecking(false);
    });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [onAccountReady]);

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
    const ids = reorderedHabits.map((habit) => habit.id);
    if (user) return cloud.reorder(ids) ?? Promise.resolve(false);
    setGuest((current) => {
      const byId = new Map(current.habits.map((habit) => [habit.id, habit]));
      const order = mergeHabitOrder(current.habits, ids);
      return { ...current, habits: order.map((id) => byId.get(id)!) };
    });
  };

  const pending = cloud.state?.pending.some((entry) => entry.operation.kind !== 'initialize');

  const handleSignOut = async () => {
    if (isSigningOut) return;
    if (pending && !window.confirm('Sign out of this browser? Unsynced changes will stay here and resume syncing when you sign back into this account.')) return;

    setIsSigningOut(true);
    try {
      const { signOut } = await import('../lib/supabase');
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

  const handleSaveSetupHabits = (newHabits: Habit[]) => {
    setGuest((current) => ({ ...current, habits: newHabits }));
  };

  const syncMessage = cloud.error ?? (pending && !cloud.syncing
    ? 'Changes are saved on this device and will sync when connected.'
    : cloud.offline ? 'Offline. Showing habits saved on this device.' : undefined);
  const canRecoverLegacy = guest.legacySource;
  const canImportGuest = Boolean(user && cloud.state && guest.habits.length && !cloud.state.guestImportRequested);

  const deleteGuestData = () => {
    const empty = { habits: [], legacySource: false };
    for (const key of LEGACY_STORAGE_KEYS) localStorage.removeItem(key);
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(empty));
    storedGuest.current = empty;
    setGuest(empty);
  };

  const deleteCloudData = async (confirmation: string) => {
    if (!user || !cloud.state?.revision) throw new Error('Load your account before deleting data.');
    const id = user.id;
    const { eraseCloudData } = await import('../lib/supabase');
    const epoch = await eraseCloudData(id, cloud.state.epoch ?? 0, confirmation);
    const saved = await cloud.applyReset(id, epoch);
    cloud.retry();
    if (!saved) throw new Error('Cloud deletion succeeded, but local cleanup could not be confirmed. Reconnect or clear this browser’s site data.');
  };

  const deleteAccount = async (confirmation: string) => {
    if (!user) throw new Error('Sign in before deleting your account.');
    const id = user.id;
    const { eraseCloudAccount } = await import('../lib/supabase');
    await eraseCloudAccount(id, confirmation);
    const purged = cloud.purge(id);
    if (purged) await purged;
    else {
      const store = accountSyncStore(id);
      let cleared = true;
      try { await store.erase(); } catch { cleared = false; }
      finally { store.close(); }
      finishAccountDeletion(id, cleared);
    }
  };

  return {
    user, sessionReady, isAuthChecking, authBannerError, setAuthBannerError,
    habits, guest, cloud, syncMessage, canRecoverLegacy, canImportGuest,
    signOutNotice, setSignOutNotice, handleSignOut, handleGuestImport,
    handleToggleHabit, handleAddHabit, handleDeleteHabit, handleEditHabit, handleReorderHabits,
    handleSaveSetupHabits, deleteGuestData, deleteCloudData, deleteAccount,
  };
}
