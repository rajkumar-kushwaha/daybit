import type { User } from '@supabase/supabase-js';

export type HabitProfile = Pick<User, 'id' | 'email' | 'user_metadata'>;
const PROFILE_KEY = 'daybit_last_habit_account_v1';

export function saveHabitProfile(user: HabitProfile | null) {
  try {
    if (user) {
      const profile: HabitProfile = {
        id: user.id,
        email: user.email,
        user_metadata: { full_name: user.user_metadata?.full_name },
      };
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } else {
      localStorage.removeItem(PROFILE_KEY);
    }
  } catch {
    // The live session can still be used if browser storage is unavailable.
  }
}

export function readOfflineHabitProfile(): HabitProfile | null {
  try {
    const stored = localStorage.getItem(PROFILE_KEY);
    const profile = stored ? JSON.parse(stored) as HabitProfile : null;
    return typeof profile?.id === 'string' ? profile : null;
  } catch {
    return null;
  }
}
