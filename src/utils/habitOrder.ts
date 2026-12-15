import type { Habit } from '../types/habit';

export interface HabitSlot {
  id: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export function findHabitDropTarget(
  slots: HabitSlot[],
  draggedId: string,
  centerX: number,
  centerY: number,
  multiColumn: boolean,
): HabitSlot | undefined {
  // Use the destination's inner half. A small reversal near an edge should
  // leave the current order alone, even during a neighbor's animation.
  return slots.find(({ id, left, right, top, bottom }) => {
    if (id === draggedId) return false;
    const insetX = multiColumn ? (right - left) / 4 : 0;
    const insetY = (bottom - top) / 4;
    return (!multiColumn || (centerX >= left + insetX && centerX <= right - insetX))
      && centerY >= top + insetY && centerY <= bottom - insetY;
  });
}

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
