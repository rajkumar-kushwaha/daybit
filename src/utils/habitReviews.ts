import type { Habit } from '../types/habit';
import { getCalendarDay, getDaysForMonth } from './dateUtils.ts';
import { calculateMonthlyAnalytics } from './habitAnalytics.ts';

export function yearlyHeatmap(year: number, today: Date, habits: Habit[]) {
  const dates = Array.from({ length: 12 }, (_, month) => getDaysForMonth(year, month, today)).flat();
  const { daily } = calculateMonthlyAnalytics(dates, habits);
  const offset = (dates[0].date.getDay() + 6) % 7;

  return daily.map((day, index) => ({
    ...day,
    date: dates[index].date,
    column: Math.floor((index + offset) / 7) + 1,
    row: (index + offset) % 7 + 1,
    intensity: day.count > 0 ? Math.ceil(4 * day.count / day.eligible) : 0,
  }));
}

export function reviewYears(habits: Habit[], currentYear: number): number[] {
  let earliest = currentYear;
  for (const habit of habits) {
    const date = new Date(habit.createdAt);
    const year = /^\d{4}-\d{2}-\d{2}$/.test(habit.createdAt) ? Number(habit.createdAt.slice(0, 4)) : date.getFullYear();
    if (year >= 100) earliest = Math.min(earliest, year);
    for (const completion of Object.keys(habit.completions)) {
      const completionYear = Number(completion.slice(0, 4));
      if (/^\d{4}-\d{2}-\d{2}$/.test(completion) && completionYear >= 100 && Number.isFinite(Date.parse(completion))) {
        earliest = Math.min(earliest, completionYear);
      }
    }
  }
  return Array.from({ length: currentYear - earliest + 1 }, (_, offset) => currentYear - offset);
}

export function weeklyReview(today: Date, habits: Habit[]) {
  const weekday = (today.getDay() + 6) % 7;
  const week = (offset: number) => Array.from({ length: weekday + 1 }, (_, index) =>
    getCalendarDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() - weekday + offset + index), today),
  );
  const thisWeek = week(0);
  const previousWeek = week(-7);
  const current = calculateMonthlyAnalytics(thisWeek, habits);
  const previous = calculateMonthlyAnalytics(previousWeek, habits);
  const topHabits = habits.flatMap((habit) => {
    const completed = current.completedByHabit.get(habit.id) ?? 0;
    const eligible = current.eligibleByHabit.get(habit.id) ?? 0;
    return completed > 0 ? [{ id: habit.id, name: habit.name, completed, eligible }] : [];
  }).sort((a, b) => b.completed * a.eligible - a.completed * b.eligible || b.completed - a.completed);

  return {
    thisWeek,
    previousWeek,
    current: current.summary,
    previous: previous.summary,
    topHabits: topHabits.slice(0, 3),
  };
}
