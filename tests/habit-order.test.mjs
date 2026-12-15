import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findHabitDropTarget, mergeHabitOrder, moveHabit } from '../src/utils/habitOrder.ts';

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

test('dragging near a slot edge keeps the current order until the habit moves into the slot', () => {
  const slots = [
    { id: 'water', left: 20, right: 350, top: 0, bottom: 64 },
    { id: 'read', left: 20, right: 350, top: 76, bottom: 156 },
  ];
  assert.equal(findHabitDropTarget(slots, 'water', 100, 30, false), undefined);
  assert.equal(findHabitDropTarget(slots, 'water', 100, 82, false), undefined);
  assert.equal(findHabitDropTarget(slots, 'water', 100, 116, false)?.id, 'read');
  const reordered = slots.map((slot) => ({ ...slot, id: slot.id === 'water' ? 'read' : 'water' }));
  assert.equal(findHabitDropTarget(reordered, 'water', 100, 116, false), undefined);
  assert.equal(findHabitDropTarget(reordered, 'water', 100, 32, false)?.id, 'read');
});

test('calendar drag can target another column or row and ignores the space between cards', () => {
  const slots = [
    { id: 'water', left: 0, right: 200, top: 0, bottom: 200 },
    { id: 'read', left: 220, right: 420, top: 0, bottom: 200 },
    { id: 'walk', left: 0, right: 200, top: 220, bottom: 420 },
  ];
  assert.equal(findHabitDropTarget(slots, 'water', 210, 100, true), undefined);
  assert.equal(findHabitDropTarget(slots, 'water', 320, 100, true)?.id, 'read');
  assert.equal(findHabitDropTarget(slots, 'water', 100, 320, true)?.id, 'walk');
});
