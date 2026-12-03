import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultReminder, isReminderTime, parseReminder, reminderIsDue } from '../src/utils/dailyReminder.ts';

test('local reminder time is validated and corrupt preferences are safely disabled', () => {
  assert.equal(isReminderTime('00:00'), true);
  assert.equal(isReminderTime('23:59'), true);
  assert.equal(isReminderTime('24:00'), false);
  assert.equal(isReminderTime('10:60'), false);
  assert.equal(isReminderTime(1900), false);
  assert.deepEqual(parseReminder('{'), defaultReminder);
  assert.deepEqual(parseReminder('{"time":"25:00","enabled":true}'), defaultReminder);
  assert.deepEqual(parseReminder('{"time":"18:30","enabled":true,"device":true}'), { enabled: true, time: '18:30', device: true });
});

test('a reminder becomes due at the chosen local time and only once that day', () => {
  const settings = { enabled: true, time: '19:00', device: false };
  assert.equal(reminderIsDue(settings, new Date(2026, 11, 4, 18, 59), null), false);
  assert.equal(reminderIsDue(settings, new Date(2026, 11, 4, 19), null), true);
  assert.equal(reminderIsDue(settings, new Date(2026, 11, 4, 23, 59), '2026-12-04'), false);
  assert.equal(reminderIsDue(settings, new Date(2026, 11, 5, 20), '2026-12-04'), true);
  assert.equal(reminderIsDue(defaultReminder, new Date(2026, 11, 4, 23), null), false);
});
