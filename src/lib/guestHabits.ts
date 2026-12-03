import { getDefaultHabits } from '../data/initialHabits';
import type { Habit } from '../types/habit';

export const GUEST_STORAGE_KEY = 'daybit_guest_habits_v1';
export const LEGACY_STORAGE_KEYS = ['daybit_habits_v2', 'daybit_habits_v1'];

interface GuestWorkspace {
  habits: Habit[];
  legacySource: boolean;
}

function parseStored<T>(raw: string | null): T | undefined {
  try {
    return raw ? JSON.parse(raw) as T : undefined;
  } catch {
    return undefined;
  }
}

export function readGuestWorkspace(): GuestWorkspace {
  try {
    const saved = parseStored<GuestWorkspace>(localStorage.getItem(GUEST_STORAGE_KEY));
    if (Array.isArray(saved?.habits)) return saved;

    let legacySource = false;
    for (const key of LEGACY_STORAGE_KEYS) {
      const raw = localStorage.getItem(key);
      legacySource ||= raw !== null;
      const habits = parseStored<Habit[]>(raw);
      if (Array.isArray(habits)) return { habits, legacySource: true };
    }
    return { habits: getDefaultHabits(), legacySource };
  } catch {
    // Guest tracking still works in memory when browser storage is unavailable.
    return { habits: getDefaultHabits(), legacySource: false };
  }
}

export function downloadLegacyBackup(guestHabits: Habit[]) {
  const legacyEntries = Object.fromEntries(LEGACY_STORAGE_KEYS.map((key) => [key, localStorage.getItem(key)]));
  const backup = new Blob([JSON.stringify({ guestHabits, legacyEntries }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(backup);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'daybit-habit-recovery.json';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
