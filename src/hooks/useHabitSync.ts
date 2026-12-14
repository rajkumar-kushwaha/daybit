import { useEffect, useMemo, useRef, useState } from 'react';
import { queueGuestImport, resetSyncState, syncHabits, visibleHabits } from '../lib/habitSync';
import type { HabitOperation, SyncState } from '../lib/habitSync';
import { accountSyncStore } from '../lib/habitSyncStore';
import { mergeHabitOrder } from '../utils/habitOrder';
import type { Habit } from '../types/habit';

type OperationBuilder = (habits: Habit[]) => HabitOperation | undefined;
type Controller = {
  accountId: string;
  change: (update: (state: SyncState) => SyncState) => Promise<boolean>;
  retry: () => void;
  purge: () => Promise<void>;
};

export function useHabitSync(accountId: string | undefined, onRemoved: (id: string, cleared: boolean) => void) {
  const controller = useRef<Controller>();
  const [view, setView] = useState<{ accountId: string; state: SyncState }>();
  const [activity, setActivity] = useState<{
    accountId: string;
    syncing: boolean;
    offline: boolean;
    error?: string;
  }>();

  useEffect(() => {
    if (!accountId) return;
    const id = accountId;
    const store = accountSyncStore(id);
    const channel = typeof BroadcastChannel === 'undefined' ? undefined : new BroadcastChannel('daybit-habit-sync');
    let stopped = false;
    let running = false;
    let requested = false;
    let failures = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let storageError = false;
    const active = () => !stopped;
    const publish = (state: SyncState) => {
      if (active()) setView({ accountId: id, state });
    };
    const report = (syncing: boolean, error?: string) => {
      if (active()) setActivity({
        accountId: id,
        syncing,
        offline: !navigator.onLine,
        error: storageError ? 'A change could not be saved on this device. Check browser storage and try the change again.' : error,
      });
    };

    async function purge(broadcast = true) {
      stopped = true;
      clearTimeout(retryTimer);
      if (broadcast) channel?.postMessage({ deletedAccount: id });
      let cleared = true;
      try { await store.erase(); } catch { cleared = false; }
      setView((current) => current?.accountId === id ? undefined : current);
      onRemoved(id, cleared);
    }

    async function run() {
      if (running || stopped) return;
      running = true;
      requested = false;
      clearTimeout(retryTimer);
      let failed = false;
      try {
        if (!navigator.onLine) {
          report(false);
          return;
        }
        await ready;
        const { fetchCloudHabits, sendHabitOperation } = await import('../lib/supabase');
        if (!active()) return;
        report(true);
        await syncHabits(store, {
          send: (entry, epoch) => sendHabitOperation(id, entry, epoch),
          fetch: () => fetchCloudHabits(id),
        }, active, publish);
        failures = 0;
        report(false);
      } catch (error) {
        failed = true;
        if (active() && typeof error === 'object' && error !== null && 'code' in error && error.code === 'P0002') {
          await purge();
          return;
        }
        report(false, 'Cloud sync is unavailable. Pending changes are saved on this device.');
        if (active()) {
          retryTimer = setTimeout(run, Math.min(60_000, 1_000 * 2 ** Math.min(failures++, 6)));
        }
      } finally {
        running = false;
        if (requested && !failed) void run();
      }
    }

    function requestSync() {
      requested = true;
      void run();
    }

    const ready = store.update((state) => state.initialized ? state : {
      ...state,
      initialized: true,
      pending: [{ id: crypto.randomUUID(), operation: { kind: 'initialize', habits: [] } }, ...state.pending],
    });

    function onStorageError() {
      storageError = true;
      report(false);
    }

    controller.current = {
      accountId: id,
      change: async (update) => {
        try {
          await ready;
          if (!active()) return false;
          let changed = false;
          const state = await store.update((current) => {
            if (!active()) return current;
            const next = update(current);
            changed = next !== current;
            return next;
          });
          if (active() && changed) {
            storageError = false;
            publish(state);
            channel?.postMessage(id);
            requestSync();
          }
          return changed;
        } catch {
          onStorageError();
          return false;
        }
      },
      retry: requestSync,
      purge,
    };

    void ready.then((state) => {
      publish(state);
      requestSync();
    }).catch(onStorageError);

    if (channel) channel.onmessage = (event) => {
      if (event.data?.deletedAccount === id) {
        if (active()) void purge(false);
        return;
      }
      if (event.data !== id) return;
      void store.read().then(publish).catch(onStorageError);
      requestSync();
    };
    let unsubscribeRealtime: (() => void) | undefined;
    void import('../lib/supabase').then(({ supabase }) => {
      if (!active()) return;
      const realtime = supabase.channel(`daybit-habits:${id}`)
        .on('postgres_changes', {
          event: '*', schema: 'public', table: 'habits', filter: `user_id=eq.${id}`,
        }, requestSync)
        .subscribe((status) => {
          // An edit can land between the online refresh and the channel rejoin.
          if (status === 'SUBSCRIBED') requestSync();
        });
      unsubscribeRealtime = () => { void supabase.removeChannel(realtime); };
    }).catch(() => {
      // Focus and online events still drive synchronization without Realtime.
    });
    const onVisible = () => {
      if (document.visibilityState === 'visible') requestSync();
    };
    window.addEventListener('online', requestSync);
    window.addEventListener('offline', requestSync);
    window.addEventListener('focus', requestSync);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      stopped = true;
      controller.current = undefined;
      clearTimeout(retryTimer);
      channel?.close();
      store.close();
      unsubscribeRealtime?.();
      window.removeEventListener('online', requestSync);
      window.removeEventListener('offline', requestSync);
      window.removeEventListener('focus', requestSync);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [accountId, onRemoved]);

  const state = accountId && view?.accountId === accountId ? view.state : undefined;
  const status = activity?.accountId === accountId ? activity : undefined;
  const currentController = () => controller.current?.accountId === accountId ? controller.current : undefined;
  const habits = useMemo(() => state ? visibleHabits(state) : [], [state]);
  return {
    state,
    habits,
    syncing: Boolean(status?.syncing),
    error: status?.error,
    offline: Boolean(status?.offline),
    enqueue: (build: OperationBuilder) => currentController()?.change((current) => {
      const operation = build(visibleHabits(current));
      return operation ? {
        ...current,
        pending: [...current.pending, { id: crypto.randomUUID(), operation }],
        order: operation.kind === 'create' ? [operation.habit.id, ...current.order] : current.order,
      } : current;
    }),
    importGuest: (habits: Habit[]) => currentController()?.change((current) =>
      queueGuestImport(current, habits, crypto.randomUUID()),
    ),
    reorder: (ids: string[]) => currentController()?.change((current) => ({
      ...current, order: mergeHabitOrder(visibleHabits(current), ids),
    })),
    dismissMissing: () => currentController()?.change((current) => ({ ...current, missingHabit: false })),
    retry: () => currentController()?.retry(),
    purge: (id: string) => controller.current?.accountId === id ? controller.current.purge() : undefined,
    applyReset: (id: string, epoch: number) => controller.current?.accountId === id
      ? controller.current.change((state) => (state.epoch ?? 0) < epoch ? resetSyncState(state, epoch) : { ...state })
      : undefined,
  };
}
