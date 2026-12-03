import { useEffect, useRef, useState } from 'react';
import { defaultReminder, parseReminder, reminderIsDue } from '../utils/dailyReminder';
import type { ReminderSettings } from '../utils/dailyReminder';
import { localDateKey } from '../utils/dateUtils';

function readPreference(key: string) {
  try {
    return parseReminder(localStorage.getItem(key));
  } catch {
    return defaultReminder;
  }
}

export function useDailyReminder(accountId: string | undefined, hasUncheckedHabits: boolean) {
  const key = `daybit_reminder_v1:${accountId ?? 'guest'}`;
  const [saved, setSaved] = useState(() => ({ key, settings: readPreference(key) }));
  const [notice, setNotice] = useState<{ key: string; date: string }>();
  const [errorKey, setErrorKey] = useState<string>();
  const lastInTab = useRef(new Map<string, string>());
  const settings = saved.key === key ? saved.settings : readPreference(key);

  useEffect(() => {
    setSaved({ key, settings: readPreference(key) });
    function syncPreference(event: StorageEvent) {
      if (event.key === key) setSaved({ key, settings: readPreference(key) });
    }
    window.addEventListener('storage', syncPreference);
    return () => window.removeEventListener('storage', syncPreference);
  }, [key]);

  const { enabled, time, device } = settings;
  useEffect(() => {
    if (!enabled || !hasUncheckedHabits) return;
    const lastKey = `${key}:last`;
    let timer: ReturnType<typeof setTimeout>;

    function check() {
      clearTimeout(timer);
      const now = new Date();
      const date = localDateKey(now);
      let lastDate = lastInTab.current.get(key) ?? null;
      try { lastDate = localStorage.getItem(lastKey) ?? lastDate; } catch { /* use in-memory state */ }
      if (reminderIsDue({ enabled, time, device }, now, lastDate)) {
        lastInTab.current.set(key, date);
        try { localStorage.setItem(lastKey, date); } catch { /* reminders continue in this tab */ }
        setNotice({ key, date });
        if (device && typeof Notification !== 'undefined' && Notification.permission === 'granted' && 'serviceWorker' in navigator) {
          void navigator.serviceWorker.getRegistration().then((registration) => registration?.showNotification('DAYBIT', {
            body: 'Time to check in on today’s habits.',
            icon: '/icons/flame-icon-192.png',
            tag: 'daybit-daily-reminder',
            data: { kind: 'daily-reminder' },
          })).catch(() => { /* in-app reminder is already visible */ });
        }
      }
      // Wake when the configured time is next due, or when the app resumes.
      const [hour, minute] = time.split(':').map(Number);
      const scheduled = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute);
      const next = scheduled.getTime() > now.getTime()
        ? scheduled
        : new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, hour, minute);
      timer = setTimeout(check, next.getTime() - now.getTime());
    }

    check();
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [key, enabled, time, device, hasUncheckedHabits]);

  return {
    settings,
    due: enabled && notice?.key === key && notice.date === localDateKey(new Date()),
    error: errorKey === key,
    dismiss: () => setNotice(undefined),
    save: (next: ReminderSettings) => {
      try {
        localStorage.setItem(key, JSON.stringify(next));
        setErrorKey(undefined);
      } catch {
        setErrorKey(key);
      }
      setSaved({ key, settings: next });
    },
  };
}
