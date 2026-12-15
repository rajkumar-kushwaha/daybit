import { useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { flushSync } from 'react-dom';
import type { Habit } from '../types/habit';
import { findHabitDropTarget, moveHabit } from '../utils/habitOrder';
import type { HabitSlot } from '../utils/habitOrder';

type SaveOrder = (habits: Habit[]) => void | Promise<boolean>;
type View = 'today' | 'cards' | 'table';
const settleEasing = 'cubic-bezier(0.22, 0.85, 0.32, 1.12)';

function habitRows(grid: HTMLDivElement | null) {
  return Array.from(grid?.querySelectorAll<HTMLElement>('[data-habit-id]') ?? []);
}

function visualPositions(rows: HTMLElement[]) {
  return new Map(rows.map((row) => [row, row.getBoundingClientRect()]));
}

function sameOrder(a: Habit[], b: Habit[]) {
  return a.length === b.length && a.every(({ id }, index) => id === b[index].id);
}

export function useHabitReorder(
  habits: Habit[],
  gridRef: RefObject<HTMLDivElement>,
  view: View,
  enabled: boolean,
  onReorderHabits?: SaveOrder,
) {
  const [preview, setPreview] = useState<Habit[] | null>(null);
  const [optimisticOrder, setOptimisticOrder] = useState<Habit[] | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const currentHabits = new Map(habits.map((habit) => [habit.id, habit]));
  const order = preview ?? optimisticOrder;
  const displayedHabits = order?.length === habits.length && order.every(({ id }) => currentHabits.has(id))
    ? order.map(({ id }) => currentHabits.get(id)!)
    : habits;

  const latest = useRef({ habits, displayedHabits, onReorderHabits });
  latest.current = { habits, displayedHabits, onReorderHabits };
  const drag = useRef<{ invalidate: () => void; base: Habit[] }>();
  const animations = useRef(new Map<HTMLElement, Animation>());
  const saveVersion = useRef(0);
  const focusAfterMove = useRef<HTMLButtonElement | null>(null);

  function stopAnimations() {
    for (const [row, motion] of animations.current) {
      motion.cancel();
      row.removeAttribute('data-habit-settling');
    }
    animations.current.clear();
  }

  function animateRows(before: Map<HTMLElement, DOMRect>, rows: HTMLElement[], lifted?: HTMLElement) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Read every destination before starting animations, so the reads share one layout.
    const after = visualPositions(rows.filter((row) => row.hasAttribute('data-habit-id')));
    for (const [row, end] of after) {
      const start = before.get(row);
      if (!start) continue;
      const x = start.left - end.left;
      const y = start.top - end.top;
      if (Math.abs(x) < 1 && Math.abs(y) < 1) continue;
      const motion = row.animate(
        [{ translate: `${x}px ${y}px` }, { translate: '0px 0px' }],
        { duration: row === lifted ? 240 : 200, easing: settleEasing },
      );
      if (row === lifted) row.setAttribute('data-habit-settling', '');
      animations.current.set(row, motion);
      motion.onfinish = () => {
        if (row === lifted) row.removeAttribute('data-habit-settling');
        animations.current.delete(row);
      };
    }
  }

  useLayoutEffect(() => {
    if (!drag.current || sameOrder(drag.current.base, habits)) return;
    drag.current.invalidate();
    setPreview(null);
  }, [habits]);

  useLayoutEffect(() => {
    setPreview(null);
    return () => {
      drag.current?.invalidate();
      stopAnimations();
    };
  }, [view, enabled]);

  useLayoutEffect(() => () => { saveVersion.current++; }, []);

  useLayoutEffect(() => {
    focusAfterMove.current?.focus({ preventScroll: true });
    focusAfterMove.current = null;
  });

  function saveOrder(next: Habit[], habit: Habit) {
    const result = latest.current.onReorderHabits?.(next);
    const position = next.findIndex(({ id }) => id === habit.id) + 1;
    setAnnouncement(`${habit.name}, position ${position} of ${next.length}`);
    const version = ++saveVersion.current;
    if (!result) return;
    setOptimisticOrder(next);
    void result.then((saved) => {
      if (version !== saveVersion.current) return;
      setOptimisticOrder(null);
      if (!saved) setAnnouncement('Could not save habit order.');
    });
  }

  function handleReorderKey(event: KeyboardEvent<HTMLButtonElement>, habitId: string) {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    if (drag.current) return;
    const list = latest.current.displayedHabits;
    const index = list.findIndex(({ id }) => id === habitId);
    if (index < 0) return;
    const target = list[index + (event.key === 'ArrowUp' ? -1 : 1)];
    if (!target) return;
    focusAfterMove.current = event.currentTarget;
    saveOrder(moveHabit(list, habitId, target.id), list[index]);
  }

  function handlePointerDown(event: ReactPointerEvent, habitId: string) {
    if (!enabled || drag.current || !event.isPrimary || event.button !== 0) return;
    const handle = event.currentTarget;
    const sourceRow = handle.closest<HTMLElement>('[data-habit-id]');
    const grid = gridRef.current;
    if (!sourceRow || !grid) return;
    const row = sourceRow;
    event.stopPropagation();
    stopAnimations();

    const { pointerId } = event;
    const startX = event.clientX;
    const startY = event.clientY;
    const startScroll = window.scrollY;
    const initialOrder = latest.current.displayedHabits;
    const sourceHabit = initialOrder.find(({ id }) => id === habitId);
    if (!sourceHabit) return;
    const source = sourceHabit;
    let next = initialOrder;
    let scrollY = startScroll;
    let clientX = startX;
    let clientY = startY;
    let frame = 0;
    let lifted = false;
    let rows = habitRows(grid);
    let slots = measureSlots();
    const startSlot = slots.find(({ id }) => id === habitId);
    if (!startSlot) return;
    const origin = startSlot;
    const multiColumn = view === 'cards' && slots.some(({ left }) => Math.abs(left - origin.left) > 1);

    function measureSlots(): HabitSlot[] {
      return rows.map((item) => {
        const bounds = item.getBoundingClientRect();
        return {
          id: item.dataset.habitId!,
          left: bounds.left, right: bounds.right,
          top: bounds.top + scrollY, bottom: bounds.bottom + scrollY,
        };
      });
    }

    function updateDrag() {
      const slot = slots.find(({ id }) => id === habitId)!;
      const x = multiColumn ? origin.left - slot.left + clientX - startX : 0;
      const y = origin.top - slot.top + clientY - startY + scrollY - startScroll;
      row.style.translate = `${x}px ${y}px`;
    }

    function move() {
      frame = 0;
      if (!lifted && Math.hypot(clientX - startX, clientY - startY) < 5) return;
      if (!lifted) {
        lifted = true;
        row.setAttribute('data-habit-dragging', '');
        if (frame === 0) frame = requestAnimationFrame(tick);
      }
      scrollY = window.scrollY;
      updateDrag();
      const centerX = (origin.left + origin.right) / 2 + clientX - startX;
      const centerY = (origin.top + origin.bottom) / 2 + clientY - startY + scrollY - startScroll;
      const target = findHabitDropTarget(slots, habitId, centerX, centerY, multiColumn);
      if (target) {
        const before = visualPositions(rows);
        stopAnimations();
        row.style.removeProperty('translate');
        next = moveHabit(next, habitId, target.id);
        flushSync(() => setPreview(next));
        rows = habitRows(grid);
        slots = measureSlots();
        updateDrag();
        animateRows(before, rows.filter((item) => item !== row));
      }
    }

    function tick() {
      const edge = 64;
      const distance = clientY < edge ? clientY - edge : Math.max(0, clientY - window.innerHeight + edge);
      const previousScroll = window.scrollY;
      if (lifted && distance) window.scrollBy({ top: Math.max(-14, Math.min(14, distance / 4)), behavior: 'instant' });
      move();
      if (!frame && window.scrollY !== previousScroll) frame = requestAnimationFrame(tick);
    }

    function pointerMove(moveEvent: PointerEvent) {
      if (moveEvent.pointerId !== pointerId) return;
      clientX = moveEvent.clientX;
      clientY = moveEvent.clientY;
      if (!frame) frame = requestAnimationFrame(tick);
    }

    function cleanup() {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', pointerMove);
      window.removeEventListener('pointerup', pointerUp);
      window.removeEventListener('pointercancel', pointerCancel);
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('blur', cancel);
      window.removeEventListener('resize', cancel);
      grid?.removeEventListener('lostpointercapture', lostCapture);
      if (grid?.hasPointerCapture(pointerId)) grid.releasePointerCapture(pointerId);
      row.style.removeProperty('translate');
      row.removeAttribute('data-habit-dragging');
      drag.current = undefined;
    }

    function end(commit: boolean) {
      const before = visualPositions(rows);
      cleanup();
      if (!lifted) return;
      stopAnimations();
      flushSync(() => {
        setPreview(null);
        if (commit && !sameOrder(next, initialOrder)) saveOrder(next, source);
      });
      animateRows(before, habitRows(grid), row);
    }

    function cancel() { end(false); }
    function pointerCancel(cancelEvent: PointerEvent) {
      if (cancelEvent.pointerId === pointerId) cancel();
    }
    function lostCapture(captureEvent: PointerEvent) {
      if (captureEvent.target === grid) pointerCancel(captureEvent);
    }
    function pointerUp(upEvent: PointerEvent) {
      if (upEvent.pointerId !== pointerId) return;
      clientX = upEvent.clientX;
      clientY = upEvent.clientY;
      cancelAnimationFrame(frame);
      move();
      end(true);
    }
    function keyDown(keyEvent: globalThis.KeyboardEvent) {
      if (keyEvent.key !== 'Escape') return;
      keyEvent.preventDefault();
      cancel();
    }

    drag.current = { invalidate: cleanup, base: latest.current.habits };
    grid.setPointerCapture(pointerId);
    grid.addEventListener('lostpointercapture', lostCapture);
    window.addEventListener('pointermove', pointerMove);
    window.addEventListener('pointerup', pointerUp);
    window.addEventListener('pointercancel', pointerCancel);
    window.addEventListener('keydown', keyDown);
    window.addEventListener('blur', cancel);
    window.addEventListener('resize', cancel);
  }

  return { displayedHabits, handlePointerDown, handleReorderKey, announcement };
}
