import { createClient } from '@supabase/supabase-js';
import { Habit } from '../types/habit';
import type { CloudWorkspace, QueuedOperation } from './habitSync';

const DEFAULT_SUPABASE_URL = 'https://sfmpfkzswawjodzilpes.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNmbXBma3pzd2F3am9kemlscGVzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE4MjAzMjcsImV4cCI6MjEwNzM5NjMyN30.dNfvdZCSt9RaHw6JdjUH_hQsT8OR9LubOiZlCiKwSTw';

export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL;
export const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

// ── Authentication Helpers ──────────────────────────────────────────────────

export const signInWithGoogle = async () => {
  // Compute redirect URL based on current origin and path
  const redirectUrl = typeof window !== 'undefined'
    ? `${window.location.origin}${window.location.pathname}`.replace(/\/$/, '')
    : undefined;

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: redirectUrl || window.location.origin,
      queryParams: {
        prompt: 'select_account',
      },
    },
  });
  if (error) throw error;
  return data;
};

export const signOut = async () => {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (!error) return;
  // Auth can clear the browser session even when server revocation fails.
  const current = await supabase.auth.getSession();
  if (current.error || current.data.session) throw error;
};

// ── Cloud Database Sync Helpers ─────────────────────────────────────────────

interface DbHabitRow {
  id: string;
  user_id: string;
  name: string;
  category: string;
  emoji: string;
  color: string;
  target_per_month: number | null;
  description: string | null;
  created_at: string;
  completions: Record<string, boolean>;
}

export const dbRowToHabit = (row: DbHabitRow): Habit => ({
  id: row.id,
  name: row.name,
  category: row.category as Habit['category'],
  emoji: row.emoji,
  color: row.color,
  targetPerMonth: row.target_per_month ?? undefined,
  description: row.description ?? undefined,
  createdAt: row.created_at,
  completions: row.completions || {},
});

async function verifyHabitSession(userId: string): Promise<void> {
  const { data, error } = await supabase.auth.getSession();
  if (error || data.session?.user.id !== userId) throw new Error('Habit account session is unavailable');
}

export async function fetchCloudHabits(userId: string): Promise<CloudWorkspace> {
  await verifyHabitSession(userId);
  const { data, error } = await supabase.rpc('read_habit_workspace', { account_id: userId });
  if (error) throw error;
  await verifyHabitSession(userId);
  const result = data as { epoch: number; habits: DbHabitRow[] };
  return { epoch: result.epoch, habits: result.habits.map(dbRowToHabit) };
}

export async function sendHabitOperation(accountId: string, entry: QueuedOperation, epoch: number): Promise<'applied' | 'missing' | 'reset'> {
  const { data, error } = await supabase.rpc(
    entry.operation.kind === 'importGuest' ? 'import_guest_habits' : 'apply_habit_operation',
    { account_id: accountId, operation_id: entry.id, operation: { ...entry.operation, epoch } },
  );
  if (error) throw error;
  if (data !== 'applied' && data !== 'missing' && data !== 'reset') throw new Error('Unexpected habit sync response');
  return data;
}

export async function eraseCloudData(accountId: string, epoch: number, confirmation: string): Promise<number> {
  const { data, error } = await supabase.rpc('erase_daybit_data', {
    account_id: accountId, expected_epoch: epoch, confirmation,
  });
  if (error) throw error;
  return data as number;
}

export async function eraseCloudAccount(accountId: string, confirmation: string): Promise<void> {
  const { error } = await supabase.rpc('erase_daybit_account', { account_id: accountId, confirmation });
  if (error && error.code !== 'P0002') throw error;
}

export async function submitFeedback(accountId: string, kind: 'bug' | 'feature', message: string): Promise<string> {
  const { data, error } = await supabase.rpc('submit_daybit_feedback', { account_id: accountId, kind, message });
  if (error) throw error;
  return data as string;
}
