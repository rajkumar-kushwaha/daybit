import { useMemo } from 'react';
import type { Habit } from '../types/habit';
import { weeklyReview } from '../utils/habitReviews';

const dateRange = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

export function HabitWeeklyReview({ habits, today }: { habits: Habit[]; today: Date }) {
  const { thisWeek, previousWeek, current, previous, topHabits } = useMemo(() => weeklyReview(today, habits), [today, habits]);
  const range = (days: typeof thisWeek) => {
    const start = dateRange.format(days[0].date);
    const end = dateRange.format(days[days.length - 1].date);
    return start === end ? start : `${start} – ${end}`;
  };
  const rate = (summary: typeof current) => summary.totalPossible ? `${summary.completionRate}%` : '—';
  const weeks = [
    { label: `This week · ${range(thisWeek)}`, summary: current },
    { label: `Previous week · ${range(previousWeek)}`, summary: previous },
  ];
  const change = current.totalPossible && previous.totalPossible ? current.completionRate - previous.completionRate : null;

  return (
    <section aria-label="Weekly review" className="daybit-panel min-w-0 space-y-4 p-4 sm:p-5">
      <h3 className="text-base font-semibold tracking-tight">Weekly review</h3>
      <dl className="grid grid-cols-2 gap-3">
        {weeks.map(({ label, summary }) => (
          <div key={label} className="rounded-xl bg-[var(--daybit-subtle)] p-3 sm:p-4">
            <dt className="text-xs text-[var(--daybit-muted)]">{label}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">{rate(summary)}</dd>
            <dd className="text-xs text-[var(--daybit-muted)]">{summary.totalLogged} of {summary.totalPossible} check-ins</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-[var(--daybit-muted)]">
        {change === null ? 'Both weeks need eligible days for a comparison.' : change === 0
          ? 'Same completion rate as the equivalent days last week.'
          : `${Math.abs(change)} percentage points ${change > 0 ? 'higher' : 'lower'} than the equivalent days last week.`}
      </p>
      <div className="border-t border-[var(--daybit-border)] pt-4">
        <h4 className="text-sm font-semibold">Best-performing habits</h4>
        {topHabits.length === 0 ? <p className="mt-2 text-sm text-[var(--daybit-muted)]">No completed habits this week.</p> : (
          <ol className="mt-2 divide-y divide-[var(--daybit-border)]">
            {topHabits.map(({ id, name, completed, eligible }) => (
              <li key={id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="break-words">{name}</span>
                <span className="shrink-0 tabular-nums text-[var(--daybit-muted)]">{completed}/{eligible} · {Math.round(100 * completed / eligible)}%</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
