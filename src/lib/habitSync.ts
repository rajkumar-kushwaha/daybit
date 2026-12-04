import type { Habit } from '../types/habit';

type HabitDetails = Omit<Habit, 'completions'>;

export type HabitOperation =
  | { kind: 'initialize' | 'importGuest'; habits: Habit[] }
  | { kind: 'checkin'; habitId: string; date: string; completed: boolean }
  | { kind: 'create'; habit: HabitDetails }
  | { kind: 'edit'; habitId: string; habit: HabitDetails }
  | { kind: 'delete'; habitId: string };

export interface QueuedOperation {
  id: string;
  operation: HabitOperation;
}

export interface SyncState {
  snapshot: Habit[];
  epoch?: number;
  revision: number;
  pending: QueuedOperation[];
  initialized: boolean;
  guestImportRequested?: boolean;
  missingHabit: boolean;
  order: string[];
}

export const emptySyncState = (): SyncState => ({
  snapshot: [],
  revision: 0,
  pending: [],
  initialized: false,
  missingHabit: false,
  order: [],
});

export interface SyncStore {
  read(): Promise<SyncState>;
  update(change: (state: SyncState) => SyncState): Promise<SyncState>;
}

export function queueGuestImport(state: SyncState, habits: Habit[], id: string): SyncState {
  if (state.guestImportRequested || habits.length === 0) return state;
  return {
    ...state,
    guestImportRequested: true,
    pending: [...state.pending, { id, operation: { kind: 'importGuest', habits } }],
  };
}

export function applyOperation(habits: Habit[], operation: HabitOperation): Habit[] {
  switch (operation.kind) {
    case 'initialize':
    case 'importGuest':
      return habits;
    case 'create':
      return habits.some((habit) => habit.id === operation.habit.id)
        ? habits
        : [{ ...operation.habit, completions: {} }, ...habits];
    case 'delete':
      return habits.filter((habit) => habit.id !== operation.habitId);
    case 'edit':
      return habits.map((habit) => habit.id === operation.habitId
        ? { ...operation.habit, completions: habit.completions }
        : habit);
    case 'checkin':
      return habits.map((habit) => {
        if (habit.id !== operation.habitId) return habit;
        const completions = { ...habit.completions };
        if (operation.completed) completions[operation.date] = true;
        else delete completions[operation.date];
        return { ...habit, completions };
      });
  }
}

export function visibleHabits(state: SyncState): Habit[] {
  const habits = state.pending.reduce(
    (list, entry) => applyOperation(list, entry.operation),
    state.snapshot,
  );
  const positions = new Map(state.order.map((id, index) => [id, index]));
  return [...habits].sort((a, b) => (positions.get(a.id) ?? Infinity) - (positions.get(b.id) ?? Infinity));
}

export interface CloudWorkspace {
  epoch: number;
  habits: Habit[];
}

export function resetSyncState(state: SyncState, epoch: number, snapshot: Habit[] = []): SyncState {
  return {
    ...emptySyncState(),
    initialized: true,
    epoch,
    snapshot,
    revision: state.revision + 1,
  };
}

export interface SyncTransport {
  send(entry: QueuedOperation, epoch: number): Promise<'applied' | 'missing' | 'reset'>;
  fetch(): Promise<CloudWorkspace>;
}

export async function syncHabits(
  store: SyncStore,
  transport: SyncTransport,
  active: () => boolean,
  publish: (state: SyncState) => void,
): Promise<void> {
  while (active()) {
    const before = await store.read();
    if (!active()) return;
    const entry = before.pending[0];
    const outcome = entry ? await transport.send(entry, before.epoch ?? 0) : undefined;
    if (!active()) return;

    // Fetch canonical data even after a duplicate acknowledgment. An older
    // operation may have been superseded since it was originally applied.
    const remote = await transport.fetch();
    if (!active()) return;
    if (remote.epoch < (before.epoch ?? 0) || (outcome === 'reset' && remote.epoch === (before.epoch ?? 0))) {
      throw new Error('Account data version could not be reconciled');
    }
    const after = await store.update((state) => {
      if (!active() || state.revision !== before.revision || state.pending[0]?.id !== entry?.id) {
        return state;
      }
      if (remote.epoch > (state.epoch ?? 0)) return resetSyncState(state, remote.epoch, remote.habits);
      return {
        ...state,
        snapshot: remote.habits,
        revision: state.revision + 1,
        pending: entry ? state.pending.slice(1) : state.pending,
        missingHabit: state.missingHabit || outcome === 'missing',
      };
    });
    if (!active()) return;
    publish(after);
    if (after.pending.length === 0) return;
  }
}
