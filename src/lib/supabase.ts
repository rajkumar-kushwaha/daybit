import { createClient, User } from '@supabase/supabase-js';
import { Habit } from '../types/habit';
import type { QueuedOperation } from './habitSync';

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

export const signInWithEmail = async (email: string, password: string) => {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  return data;
};

export const signUpWithEmail = async (email: string, password: string) => {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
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

export const getCurrentUser = async (): Promise<User | null> => {
  const { data: { user } } = await supabase.auth.getUser();
  return user;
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

export async function fetchCloudHabits(userId: string): Promise<Habit[]> {
  await verifyHabitSession(userId);
  const { data, error } = await supabase.from('habits')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .order('id');
  if (error) throw error;
  await verifyHabitSession(userId);
  return (data ?? []).map((row) => dbRowToHabit(row as DbHabitRow));
}

export async function sendHabitOperation(accountId: string, entry: QueuedOperation): Promise<'applied' | 'missing'> {
  const { data, error } = await supabase.rpc(
    entry.operation.kind === 'importGuest' ? 'import_guest_habits' : 'apply_habit_operation',
    { account_id: accountId, operation_id: entry.id, operation: entry.operation },
  );
  if (error) throw error;
  if (data !== 'applied' && data !== 'missing') throw new Error('Unexpected habit sync response');
  return data;
}
