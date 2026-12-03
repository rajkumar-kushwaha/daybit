import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeHabitOrder, moveHabit } from '../src/utils/habitOrder.ts';

const habits = [{ id: 'water' }, { id: 'read' }, { id: 'walk' }, { id: 'journal' }];

test('moving a habit keeps the other habits in order and leaves the source untouched', () => {
  assert.deepEqual(moveHabit(habits, 'walk', 'water').map(({ id }) => id), ['walk', 'water', 'read', 'journal']);
  assert.deepEqual(moveHabit(habits, 'water', 'read').map(({ id }) => id), ['read', 'water', 'walk', 'journal']);
  assert.equal(moveHabit(habits, 'water', 'missing'), habits);
  assert.deepEqual(habits.map(({ id }) => id), ['water', 'read', 'walk', 'journal']);
});

test('reordering a visible category preserves the positions of other habits', () => {
  assert.deepEqual(mergeHabitOrder(habits, ['walk', 'water']), ['walk', 'read', 'water', 'journal']);
  assert.deepEqual(mergeHabitOrder(habits, ['deleted', 'walk', 'walk', 'water']), ['walk', 'read', 'water', 'journal']);
});
