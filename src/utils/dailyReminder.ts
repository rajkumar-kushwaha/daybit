export function isReminderTime(time: unknown): time is string {
  return typeof time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
}

export function legacyReminderTime(raw: string | null): string {
  try {
    const value = raw && JSON.parse(raw);
    if (value && isReminderTime(value.time)) return value.time;
  } catch {
    // A damaged legacy preference can be replaced in Settings.
  }
  return '19:00';
}
