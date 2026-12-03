import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent as ReactPointerEvent, RefObject } from 'react';
import type { Habit } from '../types/habit';
import { moveHabit } from '../utils/habitOrder';

export function useHabitReorder(
  habits: Habit[],
  gridRef: RefObject<HTMLDivElement>,
  onReorderHabits?: (habits: Habit[]) => void,
) {
  const [draggedHabitId, setDraggedHabitId] = useState<string | null>(null);

  // Synchronous refs to prevent stale closures during rapid drag movements
  const draggedHabitIdRef = useRef<string | null>(null);
  const habitsRef = useRef(habits);
  habitsRef.current = habits;
  const onReorderHabitsRef = useRef(onReorderHabits);
  onReorderHabitsRef.current = onReorderHabits;
  const cleanupPointerListenersRef = useRef<(() => void) | null>(null);

  const handleMoveHabit = (fromId: string, toId: string) => {
    const currentHabits = habitsRef.current;
    const reorderFn = onReorderHabitsRef.current;
    if (!reorderFn) return;
    const updated = moveHabit(currentHabits, fromId, toId);
    if (updated === currentHabits) return;
    habitsRef.current = updated;
    reorderFn(updated);
  };

  const [announcement, setAnnouncement] = useState('');
  const focusAfterMove = useRef<HTMLButtonElement | null>(null);
  useLayoutEffect(() => {
    focusAfterMove.current?.focus({ preventScroll: true });
    focusAfterMove.current = null;
  }, [habits]);

  const handleReorderKey = (event: KeyboardEvent<HTMLButtonElement>, habitId: string) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const list = habitsRef.current;
    const index = list.findIndex(({ id }) => id === habitId);
    if (index < 0) return;
    const nextIndex = index + (event.key === 'ArrowUp' ? -1 : 1);
    const target = list[nextIndex];
    if (!target) return;
    focusAfterMove.current = event.currentTarget;
    handleMoveHabit(habitId, target.id);
    setAnnouncement(`${list[index].name}, position ${nextIndex + 1} of ${list.length}`);
  };

  // Clean up any lingering pointer listeners on unmount
  useEffect(() => {
    return () => {
      cleanupPointerListenersRef.current?.();
    };
  }, []);

  // Unified Pointer Drag Handler for mobile touchscreen, tablets, and desktop mouse
  const handlePointerDown = (e: ReactPointerEvent, habitId: string) => {
    // Only primary mouse button or touch/pen
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.stopPropagation();

    // Clean up any previous listener if uncleaned
    cleanupPointerListenersRef.current?.();

    draggedHabitIdRef.current = habitId;
    setDraggedHabitId(habitId);

    // Initial haptic feedback on pick-up
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.(25);
    }

    const onWindowPointerMove = (moveEvent: PointerEvent) => {
      const currentDraggedId = draggedHabitIdRef.current;
      if (!currentDraggedId) return;

      // Prevent native browser scrolling/pull-to-refresh while dragging a habit card
      if (moveEvent.cancelable) {
        moveEvent.preventDefault();
      }

      const currentY = moveEvent.clientY;
      const currentX = moveEvent.clientX;

      // Auto-scroll window if dragging near top or bottom of viewport
      if (currentY > window.innerHeight - 70) {
        window.scrollBy({ top: 8, behavior: 'auto' });
      } else if (currentY < 70) {
        window.scrollBy({ top: -8, behavior: 'auto' });
      }

      // Query all rendered habit cards
      const cards = Array.from(gridRef.current?.querySelectorAll<HTMLElement>('[data-habit-id]') ?? []);
      for (const card of cards) {
        const targetId = card.getAttribute('data-habit-id');
        if (!targetId || targetId === currentDraggedId) continue;

        const rect = card.getBoundingClientRect();
        // Check if pointer is vertically within this card's slot, with generous horizontal margin
        const inY = currentY >= rect.top && currentY <= rect.bottom;
        const inX = currentX >= rect.left - 50 && currentX <= rect.right + 50;

        if (inY && inX) {
          handleMoveHabit(currentDraggedId, targetId);
          // Haptic click tick on each slot shuffle
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate?.(12);
          }
          break;
        }
      }
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerUp);
      cleanupPointerListenersRef.current = null;

      draggedHabitIdRef.current = null;
      setDraggedHabitId(null);
    };

    const onWindowPointerUp = () => {
      cleanup();
    };

    cleanupPointerListenersRef.current = cleanup;

    // Use passive: false so we can cancel scroll gestures with moveEvent.preventDefault()
    window.addEventListener('pointermove', onWindowPointerMove, { passive: false });
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('pointercancel', onWindowPointerUp);
  };

  return { draggedHabitId, handlePointerDown, handleReorderKey, announcement };
}
