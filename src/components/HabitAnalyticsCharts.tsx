import { lazy, memo, Suspense, useEffect, useRef, useState } from 'react';
import type { Habit } from '../types/habit';
import type { MonthlyAnalytics } from '../utils/habitAnalytics';

const HabitChart = lazy(() => import('./HabitChart'));

interface Props {
  analytics: MonthlyAnalytics;
  habits: Habit[];
  defer?: boolean;
}

export const HabitAnalyticsCharts = memo(function HabitAnalyticsCharts({ analytics, habits, defer = false }: Props) {
  const region = useRef<HTMLDivElement>(null);
  const [nearViewport, setNearViewport] = useState(false);
  const loadCharts = nearViewport || !defer;
  const hasHabits = habits.length > 0;

  useEffect(() => {
    if (!hasHabits || loadCharts) return;
    if (typeof IntersectionObserver === 'undefined') {
      setNearViewport(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNearViewport(true);
        observer.disconnect();
      }
    }, { rootMargin: '200px' });
    if (region.current) observer.observe(region.current);
    return () => observer.disconnect();
  }, [hasHabits, loadCharts]);

  if (!hasHabits) return null;
  const placeholder = <div className="min-h-56" aria-busy="true" aria-label="Loading charts" />;
  return (
    <div ref={region}>
      <Suspense fallback={placeholder}>
        {loadCharts ? <HabitChart analytics={analytics} habits={habits} /> : placeholder}
      </Suspense>
    </div>
  );
});
