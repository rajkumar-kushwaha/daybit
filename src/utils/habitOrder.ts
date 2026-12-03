import type { Habit } from '../types/habit';

export function moveHabit(habits: Habit[], fromId: string, toId: string): Habit[] {
  const from = habits.findIndex(({ id }) => id === fromId);
  const to = habits.findIndex(({ id }) => id === toId);
  if (from < 0 || to < 0 || from === to) return habits;
  const next = [...habits];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

export function mergeHabitOrder(habits: Habit[], reorderedIds: string[]): string[] {
  const currentIds = new Set(habits.map(({ id }) => id));
  const moved = [...new Set(reorderedIds)].filter((id) => currentIds.has(id));
  const movedIds = new Set(moved);
  let index = 0;
  return habits.map(({ id }) => movedIds.has(id) ? moved[index++] : id);
}
