import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { DaybitBrand } from './DaybitBrand';
import { HabitIcon } from './HabitIcon';
import { STARTER_HABIT_OPTIONS, buildHabitsFromStarterIds } from '../data/initialHabits';
import type { Habit } from '../types/habit';

interface SetupScreenProps {
  existingHabits: Habit[];
  onSaveHabits: (habits: Habit[]) => void;
  onComplete: () => void;
  onOpenAuth: () => void;
  initialError?: string | null;
}

export function SetupScreen({ existingHabits, onSaveHabits, onComplete, onOpenAuth, initialError }: SetupScreenProps) {
  const [selected, setSelected] = useState<string[]>([]);
  const available = STARTER_HABIT_OPTIONS.filter((habit) => !existingHabits.some(({ id }) => id === habit.id));

  function finish(addStarters: boolean) {
    const createdAt = new Date().toISOString();
    const starters = addStarters
      ? buildHabitsFromStarterIds(selected).filter((habit) => available.some(({ id }) => habit.id === id)).map((habit) => ({ ...habit, createdAt }))
      : [];
    onSaveHabits([...existingHabits, ...starters]);
    onComplete();
  }

  return (
    <main className="mx-auto max-w-lg px-4 py-8 sm:py-16">
      <DaybitBrand />
      <div className="daybit-panel mt-6 p-5 sm:p-7">
        <h1 className="daybit-section-title">Start with one habit</h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--daybit-muted)]">Pick a starter habit or go straight to your checklist. Your progress is saved in this browser.</p>
        {initialError && <p role="alert" className="mt-3 text-sm text-rose-700 dark:text-rose-300">{initialError}</p>}
        {available.length > 0 && (
          <fieldset className="my-5 space-y-2">
            <legend className="mb-2 text-sm font-semibold">Starter habits</legend>
            {available.map((habit) => (
              <label key={habit.id} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-[var(--daybit-border)] px-3 py-2 text-sm has-[:checked]:bg-[var(--daybit-subtle)]">
                <HabitIcon name={habit.emoji} color={habit.color} className="size-5 shrink-0" />
                <span className="flex-1">{habit.name}</span>
                <input
                  type="checkbox"
                  checked={selected.includes(habit.id)}
                  onChange={(event) => {
                    const checked = event.target.checked;
                    setSelected((current) => checked ? [...current, habit.id] : current.filter((id) => id !== habit.id));
                  }}
                  className="size-4 accent-emerald-700"
                />
              </label>
            ))}
          </fieldset>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          {available.length > 0 && (
            <button type="button" disabled={selected.length === 0} onClick={() => finish(true)} className="daybit-primary gap-2 disabled:opacity-50">
              Add and continue <ArrowRight size={16} aria-hidden="true" />
            </button>
          )}
          <button type="button" onClick={() => finish(false)} className="daybit-secondary">Skip setup</button>
        </div>
        <button type="button" onClick={onOpenAuth} className="mt-4 rounded text-sm font-medium text-[var(--daybit-muted)] underline underline-offset-2">Sign In to Sync</button>
      </div>
    </main>
  );
}
