import type { KeyboardEvent, PointerEvent } from 'react';
import { ArrowUpDown, Check, GripVertical } from 'lucide-react';

export interface HabitReorderHandlers {
  handlePointerDown: (event: PointerEvent, habitId: string) => void;
  handleReorderKey: (event: KeyboardEvent<HTMLButtonElement>, habitId: string) => void;
}

interface HandleProps extends HabitReorderHandlers {
  habit: { id: string; name: string };
}

export function HabitReorderHandle({ habit, handlePointerDown, handleReorderKey }: HandleProps) {
  return (
    <button
      type="button"
      title="Drag or press Up and Down to reorder"
      aria-label={`Reorder ${habit.name}`}
      aria-keyshortcuts="ArrowUp ArrowDown"
      className="habit-reorder-handle grid size-9 shrink-0 select-none place-items-center rounded-lg text-[var(--daybit-muted)] hover:bg-[var(--daybit-subtle)] hover:text-[var(--daybit-text)]"
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => handlePointerDown(event, habit.id)}
      onKeyDown={(event) => handleReorderKey(event, habit.id)}
    >
      <GripVertical size={17} strokeWidth={2} aria-hidden="true" />
    </button>
  );
}

export function HabitReorderBanner({ onDone, className = '' }: { onDone: () => void; className?: string }) {
  return (
    <div className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-indigo-50/90 dark:bg-indigo-950/60 border border-indigo-200/90 dark:border-indigo-800/80 text-indigo-950 dark:text-indigo-100 shadow-2xs animate-fade-in ${className}`}>
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
          <ArrowUpDown className="w-3.5 h-3.5" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-bold leading-tight">Rearrange Habits</p>
          <p className="text-[10px] text-indigo-600 dark:text-indigo-400 font-medium leading-tight">Drag or use the Up and Down arrow keys on a handle.</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onDone}
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white shadow-xs cursor-pointer transition-all shrink-0"
      >
        <Check className="w-3.5 h-3.5 stroke-[3]" />
        <span>Done</span>
      </button>
    </div>
  );
}
