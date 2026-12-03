import { useMemo, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { Habit } from '../types/habit';
import { localDateKey } from '../utils/dateUtils';
import { reviewYears, yearlyHeatmap } from '../utils/habitReviews';

const shades = [
  'bg-[var(--daybit-subtle)]',
  'bg-emerald-200 dark:bg-emerald-950',
  'bg-emerald-400 dark:bg-emerald-800',
  'bg-emerald-600 dark:bg-emerald-600',
  'bg-emerald-800 dark:bg-emerald-400',
];

const dateLabel = new Intl.DateTimeFormat(undefined, { dateStyle: 'full' });
const monthLabel = new Intl.DateTimeFormat(undefined, { month: 'short' });

export function HabitYearlyHeatmap({ habits, today }: { habits: Habit[]; today: Date }) {
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [habitId, setHabitId] = useState('');
  const [date, setDate] = useState('');
  const [hovered, setHovered] = useState('');
  const years = useMemo(() => reviewYears(habits, today.getFullYear()), [habits, today]);
  const year = years.includes(selectedYear) ? selectedYear : years[0];
  const habit = habits.find(({ id }) => id === habitId);
  const days = useMemo(() => yearlyHeatmap(year, today, habit ? [habit] : habits), [year, today, habit, habits]);
  const selectedDay = days.find(({ dateStr }) => dateStr === date)
    ?? days.find(({ dateStr }) => dateStr === localDateKey(today)) ?? days[0];
  const detail = days.find(({ dateStr }) => dateStr === hovered) ?? selectedDay;

  const description = (day: (typeof days)[number]) => day.eligible
    ? `${day.count} of ${day.eligible} completed (${day.percentage}%)`
    : day.dateStr > localDateKey(today) ? 'Future date' : 'No habits due';

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const offsets: Record<string, number> = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };
    const offset = offsets[event.key];
    if (!offset) return;
    event.preventDefault();
    const next = days[index + offset];
    if (!next) return;
    event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`[data-date="${next.dateStr}"]`)?.focus();
  }

  return (
    <section aria-label="Yearly activity" className="daybit-panel min-w-0 space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-semibold tracking-tight">Yearly activity</h3>
        <div className="flex min-w-0 flex-wrap gap-2">
          <select
            aria-label="Year"
            value={year}
            onChange={(event) => { setSelectedYear(Number(event.target.value)); setDate(''); setHovered(''); }}
            className="daybit-secondary min-h-9 px-2.5"
          >
            {years.map((option) => <option key={option}>{option}</option>)}
          </select>
          <select
            aria-label="Heatmap habit"
            value={habit?.id ?? ''}
            onChange={(event) => setHabitId(event.target.value)}
            className="daybit-secondary min-h-9 max-w-[11rem] px-2.5"
          >
            <option value="">All habits</option>
            {habits.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </div>
      </div>
      <div className="overflow-x-auto pb-2 [--heatmap-cell:22px] sm:[--heatmap-cell:16px]">
        <div className="flex w-max gap-2">
          <div aria-hidden="true" className="mt-6 grid grid-rows-7 gap-[3px] text-[10px] leading-[var(--heatmap-cell)] text-[var(--daybit-muted)]">
            <span>Mon</span><span /><span>Wed</span><span /><span>Fri</span>
          </div>
          <div>
            <div aria-hidden="true" className="relative mb-1 h-5 text-[10px] text-[var(--daybit-muted)]">
              {days.filter(({ date }) => date.getDate() === 1).map((day) => (
                <span key={day.dateStr} className="absolute" style={{ left: `calc(${day.column - 1} * (var(--heatmap-cell) + 3px))` }}>{monthLabel.format(day.date)}</span>
              ))}
            </div>
            <div className="grid w-max auto-cols-[var(--heatmap-cell)] grid-rows-[repeat(7,var(--heatmap-cell))] gap-[3px]" aria-label="Daily completion graph">
              {days.map((day, index) => (
                <button
                  type="button"
                  key={day.dateStr}
                  data-date={day.dateStr}
                  tabIndex={selectedDay.dateStr === day.dateStr ? 0 : -1}
                  aria-label={`${dateLabel.format(day.date)}. ${description(day)}`}
                  aria-pressed={selectedDay.dateStr === day.dateStr}
                  title={`${day.dateStr} · ${description(day)}`}
                  onClick={() => setDate(day.dateStr)}
                  onFocus={() => setDate(day.dateStr)}
                  onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHovered(day.dateStr); }}
                  onPointerLeave={() => setHovered('')}
                  onKeyDown={(event) => navigate(event, index)}
                  className={`rounded-[3px] ${shades[day.intensity]} ${selectedDay.dateStr === day.dateStr ? 'ring-1 ring-[var(--daybit-text)]' : ''}`}
                  style={{ gridColumn: day.column, gridRow: day.row }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap justify-between gap-3 text-xs text-[var(--daybit-muted)]">
        <p className="min-w-0"><strong className="font-semibold text-[var(--daybit-text)]">{dateLabel.format(detail.date)}</strong> · {description(detail)}</p>
        <div className="flex items-center gap-1.5" aria-label="Intensity from fewer to more habits completed">
          Less {shades.map((shade) => <span key={shade} className={`size-3 rounded-sm ${shade}`} aria-hidden="true" />)} More
        </div>
      </div>
    </section>
  );
}
