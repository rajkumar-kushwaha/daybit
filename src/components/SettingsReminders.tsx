import { useEffect, useState } from 'react';
import { legacyReminderTime, isReminderTime } from '../utils/dailyReminder';
import { pushConfigured, pushSupported, readPushReminder, removePushReminder, savePushReminder, subscribeToReminders } from '../lib/pushReminders';
import type { PushReminderSchedule } from '../lib/pushReminders';

export function SettingsReminders({ accountId, active, offline, appleMobile, installed, onSignIn }: {
  accountId: string | undefined;
  active: boolean;
  offline: boolean;
  appleMobile: boolean;
  installed: boolean;
  onSignIn: () => void;
}) {
  const [time, setTime] = useState(() => {
    try { return legacyReminderTime(localStorage.getItem(`daybit_reminder_v1:${accountId}`)); }
    catch { return legacyReminderTime(null); }
  });
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>();
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [schedule, setSchedule] = useState<PushReminderSchedule | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof Notification === 'undefined' ? 'default' : Notification.permission);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const supported = pushSupported();
  const needsInstall = appleMobile && !installed;

  useEffect(() => {
    if (!active || !accountId || !supported || needsInstall) return;
    let cancelled = false;
    const updatePermission = () => setPermission(Notification.permission);
    async function refresh() {
      setLoading(true);
      setLoadFailed(false);
      try {
        const worker = await navigator.serviceWorker.getRegistration();
        if (cancelled) return;
        setRegistration(worker?.active ? worker : undefined);
        updatePermission();
        const current = await worker?.pushManager.getSubscription() ?? null;
        if (cancelled) return;
        setSubscription(current);
        if (offline) return;
        const saved = current ? await readPushReminder(accountId!, current.endpoint) : null;
        if (cancelled) return;
        setSchedule(saved);
        if (saved) setTime(saved.time);
        setError('');
      } catch {
        if (!cancelled) setLoadFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void refresh();
    navigator.serviceWorker.addEventListener('controllerchange', refresh);
    window.addEventListener('focus', updatePermission);
    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener('controllerchange', refresh);
      window.removeEventListener('focus', updatePermission);
    };
  }, [accountId, active, offline, supported, needsInstall]);

  async function enableOrSave() {
    if (!accountId || !registration || !isReminderTime(time) || busy) return;
    setBusy(true);
    setMessage('');
    setError('');
    let created: PushSubscription | undefined;
    try {
      // A new subscription asks for permission through the browser. Start
      // that call directly from the click, as Home Screen web apps require.
      const target = subscription ?? (created = await subscribeToReminders(registration));
      if (Notification.permission !== 'granted') throw new Error('Notification permission required.');
      setPermission(Notification.permission);
      await savePushReminder(accountId, target, { time, zone });
      try { localStorage.setItem(`daybit_reminder_v1:${accountId}`, JSON.stringify({ time })); }
      catch { /* The server schedule has already been saved. */ }
      setSubscription(target);
      setSchedule({ time, zone });
      setMessage('Push reminder saved for this device.');
    } catch {
      if (created) await created.unsubscribe().catch(() => {});
      setPermission(Notification.permission);
      setError(Notification.permission === 'granted'
        ? 'Could not save the push reminder. Check your connection and try again.'
        : 'Notification permission was not granted. DAYBIT cannot deliver reminders on this device.');
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    if (!accountId || !subscription || busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await removePushReminder(accountId, subscription);
      setSubscription(null);
      setSchedule(null);
      setMessage('Push reminders turned off on this device.');
    } catch {
      setError('Could not turn off push reminders. Reconnect and try again.');
    } finally {
      setBusy(false);
    }
  }

  const unavailable = needsInstall
    ? 'Add DAYBIT to the Home Screen on iPhone or iPad, then open it from its icon and allow notifications to receive reminders.'
    : !supported ? 'This browser cannot deliver push reminders.'
    : permission === 'denied' ? 'Notifications are blocked. Allow DAYBIT notifications in your device or browser settings to receive reminders.'
    : !pushConfigured ? 'Push reminders are unavailable on this deployment.'
    : offline ? 'Reconnect to manage push reminders.'
    : loading ? 'Checking push reminder settings…'
    : loadFailed ? 'Could not load reminder settings. Close and reopen Settings to try again.'
    : !registration ? 'Push reminders need an active DAYBIT app worker. Reload the page online and try again.'
    : '';

  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-[var(--daybit-muted)]">
        Push reminders can arrive while DAYBIT is closed on supported devices. Sign in to set a daily reminder on this device.
      </p>
      {appleMobile && (!accountId || !needsInstall) && <p className="text-sm leading-6 text-[var(--daybit-muted)]">On iPhone or iPad, add DAYBIT to the Home Screen, open it from its icon, and allow notifications.</p>}
      {!accountId ? (
        <button type="button" className="daybit-secondary min-h-11" onClick={onSignIn}>Sign in to set a reminder</button>
      ) : (
        <>
          {unavailable && <p role="status" className="text-sm leading-6 text-[var(--daybit-muted)]">{unavailable}</p>}
          <label className="flex flex-wrap items-center justify-between gap-3 border-y border-[var(--daybit-border)] py-3">
            <span className="text-sm font-semibold">Reminder time</span>
            <input type="time" value={time} onChange={(event) => setTime(event.target.value)}
              disabled={busy || Boolean(unavailable)} className="daybit-secondary min-h-11 max-w-full text-base" />
          </label>
          <p className="text-sm text-[var(--daybit-muted)]">Time zone on this device: {zone}. Save again after changing time zones.</p>
          {schedule && <p className="text-sm">Saved schedule: {schedule.time} ({schedule.zone})</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || Boolean(unavailable) || !isReminderTime(time)}
              className="daybit-primary min-h-11 disabled:opacity-50" onClick={() => void enableOrSave()}>
              {schedule ? 'Save reminder time' : 'Enable push reminders'}
            </button>
            {schedule && <button type="button" disabled={busy || loading || offline || !subscription}
              className="daybit-secondary min-h-11 disabled:opacity-50" onClick={() => void disable()}>Turn off reminders</button>}
          </div>
        </>
      )}
      {message && <p role="status" className="text-sm">{message}</p>}
      {error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p>}
    </div>
  );
}
