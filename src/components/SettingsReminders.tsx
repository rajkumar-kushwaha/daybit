import { useId, useState } from 'react';
import { isReminderTime } from '../utils/dailyReminder';
import type { ReminderSettings } from '../utils/dailyReminder';

function ReminderSwitch({ label, detail, checked, disabled, onChange }: {
  label: string;
  detail: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  const description = useId();
  return (
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 py-3 has-[:disabled]:cursor-wait">
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{label}</span>
        <span id={description} className="mt-1 block text-sm leading-6 text-[var(--daybit-muted)]">{detail}</span>
      </span>
      <span className="relative shrink-0">
        <input
          type="checkbox"
          role="switch"
          aria-label={label}
          aria-describedby={description}
          className="peer sr-only"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span aria-hidden="true" className="block h-6 w-11 rounded-full border border-[var(--daybit-muted)] bg-[var(--daybit-subtle)] peer-checked:border-emerald-700 peer-checked:bg-emerald-700 peer-disabled:opacity-50 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--daybit-progress)] motion-safe:transition-colors" />
        <span aria-hidden="true" className="pointer-events-none absolute left-1 top-1 size-4 rounded-full bg-[var(--daybit-muted)] peer-checked:translate-x-5 peer-checked:bg-white peer-disabled:opacity-50 motion-safe:transition-transform" />
      </span>
    </label>
  );
}

export function SettingsReminders({ settings, error, due, onChange }: {
  settings: ReminderSettings;
  error: boolean;
  due: boolean;
  onChange: (settings: ReminderSettings) => void;
}) {
  const [notificationMessage, setNotificationMessage] = useState<string>();
  const [requestingPermission, setRequestingPermission] = useState(false);
  const supportsNotifications = typeof Notification !== 'undefined' && 'serviceWorker' in navigator;
  const canNotify = supportsNotifications && Notification.permission !== 'denied';

  async function changeDeviceNotifications(checked: boolean) {
    setNotificationMessage(undefined);
    if (!checked) {
      onChange({ ...settings, device: false });
      return;
    }
    setRequestingPermission(true);
    try {
      const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (permission === 'granted') {
        onChange({ ...settings, device: true });
      } else {
        setNotificationMessage('Device notification permission was not granted. In-app reminders still work.');
      }
    } catch {
      setNotificationMessage('Device notifications are unavailable in this browser.');
    } finally {
      setRequestingPermission(false);
    }
  }

  return (
    <div className="divide-y divide-[var(--daybit-border)] border-y border-[var(--daybit-border)]">
      <ReminderSwitch
        label="Daily check-in reminder"
        detail="Reminders run while Daybit is open on this device."
        checked={settings.enabled}
        disabled={requestingPermission}
        onChange={(enabled) => onChange({ ...settings, enabled })}
      />
      {settings.enabled && (
        <>
          <label className="flex min-h-12 flex-wrap items-center justify-between gap-3 py-3">
            <span>
              <span className="block text-sm font-semibold">Reminder time</span>
              <span className="mt-1 block text-sm leading-6 text-[var(--daybit-muted)]">Uses your device’s local time.</span>
            </span>
            <input
              type="time"
              aria-label="Reminder time"
              className="daybit-secondary min-h-11 max-w-full text-base font-medium"
              value={settings.time}
              disabled={requestingPermission}
              onChange={(event) => {
                if (isReminderTime(event.target.value)) onChange({ ...settings, time: event.target.value });
              }}
            />
          </label>
          {canNotify ? (
            <ReminderSwitch
              label="Device notifications"
              detail="Show the reminder as a notification too."
              disabled={requestingPermission}
              checked={settings.device && Notification.permission === 'granted'}
              onChange={(checked) => void changeDeviceNotifications(checked)}
            />
          ) : (
            <p className="py-3 text-sm leading-6 text-[var(--daybit-muted)]">Device notifications are unavailable here. Reminders appear inside Daybit.</p>
          )}
        </>
      )}
      {(notificationMessage || due || error) && (
        <div className="space-y-1 py-3 text-sm leading-6">
          {notificationMessage && <p role="status">{notificationMessage}</p>}
          {due && <p role="status">Today’s check-in reminder is due.</p>}
          {error && <p role="alert" className="text-rose-700 dark:text-rose-300">This browser could not save your reminder preference.</p>}
        </div>
      )}
    </div>
  );
}
