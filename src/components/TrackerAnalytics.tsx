import { lazy, Suspense, useState } from 'react';
import type { ActivityFeature } from '../hooks/useDaybitActivity';
import type { Habit } from '../types/habit';
import type { MonthlyAnalytics } from '../utils/habitAnalytics';
import { HabitStats } from './HabitStats';
import { HabitAnalyticsCharts } from './HabitAnalyticsCharts';

const Yearly = lazy(() => import('./HabitYearlyHeatmap').then((module) => ({ default: module.HabitYearlyHeatmap })));
const Weekly = lazy(() => import('./HabitWeeklyReview').then((module) => ({ default: module.HabitWeeklyReview })));
const periods = ['Month', 'Week', 'Year'] as const;

export function TrackerAnalytics({ desktop, month, year, analytics, habits, filteredHabits, today, defer, recordActivity }: {
  desktop: boolean;
  month: string;
  year: number;
  analytics: MonthlyAnalytics;
  habits: Habit[];
  filteredHabits: Habit[];
  today: Date;
  defer: boolean;
  recordActivity: (feature: ActivityFeature) => void;
}) {
  const [period, setPeriod] = useState<(typeof periods)[number]>('Month');

  return (
    <section id={desktop ? 'analytics-section' : undefined} className="min-w-0 space-y-4 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <h2 className="daybit-section-title">{period === 'Month' ? (desktop ? 'Monthly analytics' : 'Monthly Performance') : 'Analytics'}</h2>
        {period === 'Month' && <span className="text-xs font-medium text-[var(--daybit-muted)]">{month} {year}</span>}
      </div>
      <div role="group" aria-label="Analytics period" className="inline-flex gap-1 rounded-xl bg-[var(--daybit-subtle)] p-1">
        {periods.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={period === option}
            className={`min-h-9 rounded-lg px-3 text-sm font-medium ${period === option ? 'bg-[var(--daybit-panel)] text-[var(--daybit-text)]' : 'text-[var(--daybit-muted)]'}`}
            onClick={() => {
              setPeriod(option);
              if (option === 'Week') recordActivity('weekly_review');
              if (option === 'Year') recordActivity('yearly_heatmap');
            }}
          >{option}</button>
        ))}
      </div>
      {period === 'Month' && (
        <>
          <HabitStats summary={analytics.summary} monthName={month} />
          <HabitAnalyticsCharts analytics={analytics} habits={filteredHabits} defer={defer} />
        </>
      )}
      <Suspense fallback={<div role="status" className="daybit-panel p-4">Loading review…</div>}>
        {period === 'Week' && <Weekly today={today} habits={filteredHabits} />}
        {period === 'Year' && <Yearly today={today} habits={habits} />}
      </Suspense>
    </section>
  );
}
