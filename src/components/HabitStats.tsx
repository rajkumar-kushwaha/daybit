import type { MonthSummary } from '../types/habit';

interface HabitStatsProps {
  summary: MonthSummary;
  monthName: string;
}

export function HabitStats({ summary, monthName }: HabitStatsProps) {
  const stats = [
    { label: 'Completion rate', value: `${summary.completionRate}%`, detail: monthName, progress: summary.completionRate },
    { label: 'Check-ins', value: summary.totalLogged, detail: `/ ${summary.totalPossible} possible` },
    { label: 'Perfect days', value: summary.perfectDaysCount, detail: summary.bestDay ? `Peak: ${summary.bestDay}` : 'No check-ins' },
    { label: 'Active habits', value: summary.currentActiveHabits, detail: 'Tracked this month' },
  ];

  return (
    <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-4">
      {stats.map(({ label, value, detail, progress }) => (
        <div key={label} className="daybit-panel min-w-0 p-3.5 sm:p-5">
          <dt className="text-xs font-medium text-[var(--daybit-muted)] sm:text-sm">{label}</dt>
          <dd className="mt-2 text-2xl font-semibold leading-none tracking-tight tabular-nums sm:text-3xl">{value}</dd>
          <dd className="mt-2 text-xs leading-normal text-[var(--daybit-muted)]">{detail}</dd>
          {progress !== undefined && (
            <div aria-hidden="true" className="mt-3 h-1 overflow-hidden rounded-full bg-[var(--daybit-subtle)]">
              <div className="h-full rounded-full bg-[var(--daybit-progress)] transition-[width]" style={{ width: `${progress}%` }} />
            </div>
          )}
        </div>
      ))}
    </dl>
  );
}
