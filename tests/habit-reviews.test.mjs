import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reviewYears, weeklyReview, yearlyHeatmap } from '../src/utils/habitReviews.ts';
import { serializeHabitExport } from '../src/utils/habitExport.ts';

const base = {
  id: 'walk', name: 'Walk', category: 'Fitness', color: '#34d399', emoji: 'activity',
  createdAt: '2023-12-28', targetPerMonth: 22, completions: {},
};

test('the heatmap includes leap days, starts weeks on Monday, and uses eligible daily rates', () => {
  const today = new Date(2024, 1, 29, 12);
  const walk = { ...base, completions: { '2024-01-01': true, '2024-02-29': true, '2024-03-01': true } };
  const read = { ...base, id: 'read', createdAt: '2024-02-29', completions: { '2024-01-01': true } };
  const days = yearlyHeatmap(2024, today, [walk, read]);
  const find = (date) => days.find(({ dateStr }) => dateStr === date);
  assert.equal(days.length, 366);
  assert.deepEqual([days[0].column, days[0].row], [1, 1]);
  assert.deepEqual([find('2024-01-01').count, find('2024-01-01').eligible], [1, 1]);
  assert.deepEqual([find('2024-02-29').percentage, find('2024-02-29').intensity], [50, 2]);
  assert.equal(find('2024-03-01').percentage, null);
  assert.equal(yearlyHeatmap(2024, today, [walk]).find(({ dateStr }) => dateStr === '2024-02-29').intensity, 4);
});

test('year selector includes gaps in history and excludes future years', () => {
  assert.deepEqual(reviewYears([{ ...base, completions: { '2029-01-01': true } }], 2026), [2026, 2025, 2024, 2023]);
  assert.deepEqual(reviewYears([], 2026), [2026]);
});

test('weekly review compares equivalent weekdays through today, including across New Year', () => {
  const today = new Date(2025, 0, 1, 12);
  const walk = { ...base, completions: { '2024-12-23': true, '2024-12-26': true, '2024-12-31': true, '2025-01-01': true } };
  const read = { ...base, id: 'read', name: 'Read', createdAt: '2025-01-01', completions: { '2025-01-01': true } };
  const review = weeklyReview(today, [walk, read]);
  assert.deepEqual(review.thisWeek.map(({ dateStr }) => dateStr), ['2024-12-30', '2024-12-31', '2025-01-01']);
  assert.deepEqual(review.previousWeek.map(({ dateStr }) => dateStr), ['2024-12-23', '2024-12-24', '2024-12-25']);
  assert.equal(review.current.completionRate, 75);
  assert.equal(review.previous.completionRate, 33);
  assert.deepEqual(review.topHabits.map(({ id, completed }) => [id, completed]), [['read', 1], ['walk', 2]]);
  assert.deepEqual(weeklyReview(today, []).topHabits, []);
});

test('exports preserve history and empty habits while omitting account metadata', () => {
  const habits = [
    { ...base, name: '=1+1', description: 'Notes, "quoted"', user_id: 'do-not-export', completions: { '2024-12-31': false, '2024-12-30': true } },
    { ...base, id: 'empty', name: 'Empty', completions: {} },
  ];
  const json = JSON.parse(serializeHabitExport(habits, 'json'));
  assert.equal(json.schemaVersion, 1);
  assert.equal(json.habits[0].user_id, undefined);
  assert.deepEqual(json.habits.map(({ id, completions }) => [id, completions]), [
    ['walk', { '2024-12-31': false, '2024-12-30': true }], ['empty', {}],
  ]);
  const csv = serializeHabitExport(habits, 'csv');
  assert.equal(csv.includes('do-not-export'), false);
  assert.match(csv, /"'=1\+1"/);
  assert.match(csv, /"Notes, ""quoted""","2024-12-30","true"\r\n/);
  assert.match(csv, /"2024-12-31","false"\r\n"empty".*,"",""\r\n$/);
  assert.equal(serializeHabitExport([], 'csv').split('\r\n').length, 2);
});
