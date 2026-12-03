import { localDateKey } from './dateUtils.ts';

export interface ReminderSettings {
  enabled: boolean;
  time: string;
  device: boolean;
}

export const defaultReminder: ReminderSettings = { enabled: false, time: '19:00', device: false };

export function parseReminder(raw: string | null): ReminderSettings {
  try {
    const value = raw && JSON.parse(raw);
    if (value && isReminderTime(value.time)) {
      return { enabled: value.enabled === true, time: value.time, device: value.device === true };
    }
  } catch {
    // A damaged preference can be replaced with defaults from Settings.
  }
  return defaultReminder;
}

export function isReminderTime(time: unknown): time is string {
  return typeof time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
}

export function reminderIsDue(settings: ReminderSettings, now: Date, lastDate: string | null): boolean {
  if (!settings.enabled || lastDate === localDateKey(now)) return false;
  const [hours, minutes] = settings.time.split(':').map(Number);
  return now.getHours() * 60 + now.getMinutes() >= hours * 60 + minutes;
}
