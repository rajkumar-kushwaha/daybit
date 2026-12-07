export interface PushReminderSchedule {
  time: string;
  zone: string;
}

const publicKey = import.meta.env.VITE_PUSH_PUBLIC_KEY ?? '';
export const pushConfigured = /^B[A-Za-z0-9_-]{86}$/.test(publicKey);

export function pushSupported() {
  return window.isSecureContext && 'serviceWorker' in navigator
    && 'PushManager' in window && 'Notification' in window;
}

export async function readPushReminder(accountId: string, endpoint: string): Promise<PushReminderSchedule | null> {
  const { supabase } = await import('./supabase');
  const { data, error } = await supabase.rpc('read_push_reminder', { p_account_id: accountId, p_endpoint: endpoint });
  if (error) throw new Error('Could not load push reminder settings.');
  return data;
}

export async function savePushReminder(accountId: string, subscription: PushSubscription, schedule: PushReminderSchedule) {
  const { supabase } = await import('./supabase');
  const { error } = await supabase.rpc('save_push_reminder', {
    p_account_id: accountId, p_subscription: subscription.toJSON(), p_time: schedule.time, p_zone: schedule.zone,
  });
  if (error) throw new Error('Could not save the push reminder.');
}

export async function removePushReminder(accountId: string, subscription: PushSubscription) {
  const { supabase } = await import('./supabase');
  const { data, error } = await supabase.rpc('remove_push_reminder', {
    p_account_id: accountId, p_endpoint: subscription.endpoint,
  });
  if (error) throw new Error('Could not turn off the push reminder.');
  // The server schedule is gone even if the browser has already invalidated
  // the subscription or can't reach its push service.
  if (data === true) await subscription.unsubscribe().catch(() => {});
}

export async function subscribeToReminders(registration: ServiceWorkerRegistration) {
  return registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
}
