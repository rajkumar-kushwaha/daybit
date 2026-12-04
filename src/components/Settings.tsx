import { useState } from 'react';
import type { HabitProfile } from '../lib/habitProfile';
import type { Theme } from '../hooks/useTheme';
import { isReminderTime } from '../utils/dailyReminder';
import type { ReminderSettings } from '../utils/dailyReminder';
import type { HabitExportFormat } from '../utils/habitExport';
import { HabitExportControls } from './HabitExportControls';
import { PrivacyControls } from './PrivacyControls';
import { FeedbackForm } from './FeedbackForm';

interface SettingsProps {
  user: HabitProfile | null;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  accountError: string | null;
  reminder: ReminderSettings;
  reminderError: boolean;
  reminderDue: boolean;
  onReminderChange: (settings: ReminderSettings) => void;
  installed: boolean;
  onInstall: () => void;
  exportReady: boolean;
  onExport: (format: HabitExportFormat) => void;
  syncStatus: string;
  pendingCount: number;
  onRetrySync: () => void;
  offline: boolean;
  onDelete: (kind: 'guest' | 'data' | 'account', phrase: string) => Promise<void>;
}

const section = 'min-w-0 space-y-2.5 border-t border-[var(--daybit-border)] py-4';
const heading = 'text-base font-semibold tracking-tight';

export function Settings({
  user, theme, onThemeChange, onSignIn, onSignOut, accountError,
  reminder, reminderError, reminderDue, onReminderChange, installed, onInstall,
  exportReady, onExport, syncStatus, pendingCount, onRetrySync, offline, onDelete,
}: SettingsProps) {
  const [notificationMessage, setNotificationMessage] = useState<string>();
  const [requestingPermission, setRequestingPermission] = useState(false);
  const supportsNotifications = typeof Notification !== 'undefined' && 'serviceWorker' in navigator;
  const canNotify = supportsNotifications && Notification.permission !== 'denied';

  async function changeDeviceNotifications(checked: boolean) {
    if (!checked) {
      onReminderChange({ ...reminder, device: false });
      return;
    }
    setRequestingPermission(true);
    try {
      const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (permission === 'granted') {
        onReminderChange({ ...reminder, device: true });
        setNotificationMessage(undefined);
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
    <div>
      <section className={section} aria-labelledby="settings-account">
        <h3 id="settings-account" className={heading}>Account</h3>
        {user ? (
          <>
            <dl className="grid gap-2 rounded-lg bg-[var(--daybit-subtle)] p-3 text-sm">
              <div>
                <dt className="text-xs text-[var(--daybit-muted)]">Profile</dt>
                <dd className="break-words font-semibold">{user.user_metadata?.full_name || user.email || 'Daybit account'}</dd>
              </div>
              {user.email && (
                <div>
                  <dt className="text-xs text-[var(--daybit-muted)]">Email</dt>
                  <dd className="break-all">{user.email}</dd>
                </div>
              )}
            </dl>
            <button type="button" className="daybit-secondary" onClick={onSignOut}>Sign Out</button>
          </>
        ) : (
          <>
            <p className="text-sm text-[var(--daybit-muted)]"><strong className="font-semibold text-[var(--daybit-text)]">Guest mode.</strong> Your habits are saved in this browser. Sign in to sync across devices.</p>
            <button type="button" className="daybit-secondary" onClick={onSignIn}>Sign In to Sync</button>
          </>
        )}
        {accountError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{accountError}</p>}
      </section>

      <fieldset className={section}>
        <legend className={heading}>Appearance</legend>
        <div className="flex flex-wrap gap-2">
          {(['light', 'dark'] as const).map((option) => (
            <label key={option} className="daybit-secondary cursor-pointer gap-2 capitalize has-[:checked]:bg-[var(--daybit-subtle)]">
              <input type="radio" name="daybit-appearance" className="accent-emerald-700" checked={theme === option} onChange={() => onThemeChange(option)} />
              {option}
            </label>
          ))}
        </div>
      </fieldset>

      <section className={section} aria-labelledby="settings-reminders">
        <h3 id="settings-reminders" className={heading}>Notifications and reminders</h3>
        <label className="flex min-h-9 items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="size-4 accent-emerald-700" checked={reminder.enabled} onChange={(event) => onReminderChange({ ...reminder, enabled: event.target.checked })} />
          Daily check-in reminder
        </label>
        <p className="text-sm text-[var(--daybit-muted)]">Reminders run while Daybit is open on this device. The time uses your device’s local clock.</p>
        {reminder.enabled && (
          <>
            <label className="flex flex-wrap items-center gap-2 text-sm">
              Reminder time
              <input
                type="time"
                className="daybit-secondary max-w-full"
                value={reminder.time}
                onChange={(event) => {
                  if (isReminderTime(event.target.value)) onReminderChange({ ...reminder, time: event.target.value });
                }}
              />
            </label>
            {canNotify ? (
              <label className="flex min-h-9 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4 accent-emerald-700"
                  disabled={requestingPermission}
                  checked={reminder.device && Notification.permission === 'granted'}
                  onChange={(event) => void changeDeviceNotifications(event.target.checked)}
                />
                Also show a device notification
              </label>
            ) : <p className="text-xs text-[var(--daybit-muted)]">Device notifications are unavailable here. Reminders appear inside Daybit.</p>}
          </>
        )}
        {notificationMessage && <p role="status" className="text-sm">{notificationMessage}</p>}
        {reminderDue && <p role="status" className="text-sm font-medium">Today’s check-in reminder is due.</p>}
        {reminderError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">This browser could not save your reminder preference.</p>}
      </section>

      <section className={section} aria-labelledby="settings-export">
        <h3 id="settings-export" className={heading}>Data export</h3>
        <HabitExportControls signedIn={Boolean(user)} ready={exportReady} onExport={onExport} />
      </section>

      <section className={section} aria-labelledby="settings-install">
        <h3 id="settings-install" className={heading}>App installation</h3>
        {installed
          ? <p className="text-sm text-[var(--daybit-muted)]">Daybit is installed on this device.</p>
          : <>
            <p className="text-sm text-[var(--daybit-muted)]">Add Daybit to your home screen to open it like an app.</p>
            <button type="button" className="daybit-secondary" onClick={onInstall}>Install Daybit</button>
          </>}
      </section>

      <section className={section} aria-labelledby="settings-sync">
        <h3 id="settings-sync" className={heading}>Sync status</h3>
        <p role="status" className="text-sm text-[var(--daybit-muted)]">{syncStatus}</p>
        {user && pendingCount > 0 && <p className="text-sm">{pendingCount} {pendingCount === 1 ? 'change' : 'changes'} waiting to sync</p>}
        {user && <button type="button" className="daybit-secondary" onClick={onRetrySync}>Retry sync</button>}
      </section>
      <PrivacyControls signedIn={Boolean(user)} accountReady={exportReady} offline={offline} onDelete={onDelete} />
      <FeedbackForm key={user?.id ?? 'guest'} accountId={user?.id} offline={offline} />
    </div>
  );
}
