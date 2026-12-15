import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getCalendarDay, getDaysForMonth } from '../src/utils/dateUtils.ts';
import { calculateHabitStreak, calculateMonthlyAnalytics } from '../src/utils/habitAnalytics.ts';

const date = (year, month, day) => new Date(year, month - 1, day, 12);
const habit = (id, createdAt, completions, category = 'Health') => ({
  id, name: id, createdAt, completions, category, color: 'blue', emoji: 'activity',
});

test('monthly totals count only eligible days for each habit and share one denominator', () => {
  const days = getDaysForMonth(2026, 11, date(2026, 12, 4));
  const water = habit('Water', date(2026, 12, 2).toISOString(), {
    '2026-11-30': true, '2026-12-01': true, '2026-12-02': true, '2026-12-03': true, '2026-12-05': true,
  });
  const read = habit('Read', '2026-12-04', {
    '2026-12-03': true, '2026-12-04': true,
  }, 'Learning');
  const later = habit('Later', '2026-12-06', { '2026-12-04': true });
  const all = calculateMonthlyAnalytics(days, [water, read, later]);

  assert.deepEqual(all.summary, {
    totalLogged: 3, totalPossible: 4, completionRate: 75, bestDay: 'Day 2',
    perfectDaysCount: 2, currentActiveHabits: 2,
  });
  assert.deepEqual([...all.completedByHabit], [['Water', 2], ['Read', 1]]);
  assert.deepEqual(all.daily.slice(0, 5).map(({ percentage }) => percentage), [null, 100, 100, 50, null]);

  const health = calculateMonthlyAnalytics(days, [water, read, later].filter((item) => item.category === 'Health'));
  assert.equal(health.summary.completionRate, 67);
  assert.equal(health.summary.currentActiveHabits, 1);
  assert.equal(health.daily[3].percentage, 0);
  assert.deepEqual([...health.completedByHabit], [['Water', 2]]);
});

test('switching between equal-length months uses the exact dates, including leap day', () => {
  const today = date(2024, 10, 1);
  const activity = habit('Run', '2024-02-29', {
    '2024-02-29': true, '2024-04-06': true, '2024-09-04': true, '2024-09-05': true,
  });
  for (const [month, expected] of [[2, 1], [4, 1], [9, 2]]) {
    const metrics = calculateMonthlyAnalytics(getDaysForMonth(2024, month - 1, today), [activity]);
    assert.equal(metrics.completedByHabit.get('Run'), expected);
  }
  const leap = calculateMonthlyAnalytics(getDaysForMonth(2024, 1, today), [activity]);
  assert.equal(leap.summary.totalPossible, 1);
  assert.equal(leap.summary.completionRate, 100);
});

test('future months and empty filters have no eligible days or false perfect days', () => {
  const today = date(2026, 12, 4);
  const activity = habit('Read', '2026-12-01', { '2027-01-01': true });
  const future = calculateMonthlyAnalytics(getDaysForMonth(2027, 0, today), [activity]);
  const empty = calculateMonthlyAnalytics(getDaysForMonth(2026, 11, today), []);
  for (const { summary, daily, completedByHabit } of [future, empty]) {
    assert.equal(summary.totalPossible, 0);
    assert.equal(summary.currentActiveHabits, 0);
    assert.equal(summary.perfectDaysCount, 0);
    assert.equal(summary.bestDay, null);
    assert.equal(completedByHabit.size, 0);
    assert.equal(daily.every(({ percentage }) => percentage === null), true);
  }
});

test('Today keeps its own date and current-month progress while browsing another month', () => {
  const now = date(2026, 12, 4);
  const today = getCalendarDay(now);
  const activity = habit('Water', '2026-11-01', {
    '2026-11-01': true, '2026-12-03': true, '2026-12-04': true,
  });
  const selected = getDaysForMonth(2026, 10, now);
  assert.equal(selected.some((day) => day.isToday), false);
  assert.equal(calculateMonthlyAnalytics(selected, [activity]).completedByHabit.get('Water'), 1);
  assert.equal(today.dateStr, '2026-12-04');
  assert.equal(today.isToday, true);
  const thisMonth = calculateMonthlyAnalytics(getDaysForMonth(2026, 11, now), [activity]);
  assert.equal(thisMonth.completedByHabit.get('Water'), 2);
  assert.equal(thisMonth.daily[today.dayNumber - 1].count, 1);
});

test('streaks span calendar boundaries and ignore future, pre-creation and malformed check-ins', () => {
  const activity = habit('Walk', '2026-10-31', {
    '2026-10-30': true, '2026-10-31': true, '2026-11-01': true, '2026-11-02': true,
    '2026-11-03': false, '2026-11-04': true, '2026-11-06': true, '2026-11-07': true,
    '2026-11-08': true, '2026-11-09': true, '2026-10-32': true, 'bad-date': true,
  });
  assert.deepEqual(calculateHabitStreak(activity, date(2026, 11, 2)), { current: 3, longest: 3 });
  assert.deepEqual(calculateHabitStreak(activity, date(2026, 11, 3)), { current: 3, longest: 3 });
  assert.deepEqual(calculateHabitStreak(activity, date(2026, 11, 6)), { current: 1, longest: 3 });
  assert.deepEqual(calculateHabitStreak(activity, date(2026, 11, 11)), { current: 0, longest: 4 });
});

test('missing legacy creation dates leave recorded history eligible', () => {
  const legacy = habit('Read', '', { '2026-12-03': true });
  const today = date(2026, 12, 4);
  assert.deepEqual(calculateHabitStreak(legacy, today), { current: 1, longest: 1 });
  assert.equal(calculateMonthlyAnalytics(getDaysForMonth(2026, 11, today), [legacy]).summary.totalLogged, 1);
});
