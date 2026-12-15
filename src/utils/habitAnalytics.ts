import type { Habit, MonthSummary } from '../types/habit';
import { localDateKey } from './dateUtils.ts';
import type { CalendarDay } from './dateUtils.ts';

function calendarDayNumber(key: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return NaN;
  const date = new Date(`${key}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== key) return NaN;
  return date.getTime() / 86_400_000;
}

function creationDay(createdAt: string): string | undefined {
  if (/^\d{4}-\d{2}-\d{2}$/.test(createdAt)) {
    return Number.isFinite(calendarDayNumber(createdAt)) ? createdAt : undefined;
  }
  const date = new Date(createdAt);
  return Number.isFinite(date.getTime()) ? localDateKey(date) : undefined;
}

export interface HabitStreak {
  current: number;
  longest: number;
}

export function calculateHabitStreak(habit: Habit, today: Date): HabitStreak {
  const end = calendarDayNumber(localDateKey(today));
  const start = calendarDayNumber(creationDay(habit.createdAt) ?? '');
  const completed = Object.entries(habit.completions)
    .filter(([, checked]) => checked === true)
    .map(([key]) => calendarDayNumber(key))
    .filter((day) => day <= end && (!Number.isFinite(start) || day >= start))
    .sort((a, b) => a - b);

  let previous = -Infinity;
  let run = 0;
  let longest = 0;
  for (const day of completed) {
    run = day === previous + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = day;
  }
  // A streak ending yesterday stays live until the end of today.
  return { current: previous >= end - 1 ? run : 0, longest };
}

export interface DailyAnalytics {
  dateStr: string;
  day: number;
  count: number;
  eligible: number;
  percentage: number | null;
  isPerfect: boolean;
}

export interface MonthlyAnalytics {
  summary: MonthSummary;
  daily: DailyAnalytics[];
  completedByHabit: Map<string, number>;
  eligibleByHabit: Map<string, number>;
}

export function calculateMonthlyAnalytics(days: CalendarDay[], habits: Habit[]): MonthlyAnalytics {
  const tracked = habits.map((habit) => ({ habit, start: creationDay(habit.createdAt) }));
  const completedByHabit = new Map<string, number>();
  const eligibleByHabit = new Map<string, number>();
  let totalLogged = 0;
  let totalPossible = 0;
  let perfectDaysCount = 0;
  let peakCount = 0;
  let bestDay: string | null = null;

  const daily = days.map((day): DailyAnalytics => {
    let count = 0;
    let eligible = 0;
    if (!day.isFuture) {
      for (const { habit, start } of tracked) {
        if (start && day.dateStr < start) continue;
        eligible++;
        eligibleByHabit.set(habit.id, (eligibleByHabit.get(habit.id) ?? 0) + 1);
        const checked = habit.completions[day.dateStr] === true ? 1 : 0;
        completedByHabit.set(habit.id, (completedByHabit.get(habit.id) ?? 0) + checked);
        count += checked;
      }
    }
    totalLogged += count;
    totalPossible += eligible;
    const isPerfect = eligible > 0 && count === eligible;
    if (isPerfect) perfectDaysCount++;
    if (count > peakCount) {
      peakCount = count;
      bestDay = `Day ${day.dayNumber}`;
    }
    return {
      dateStr: day.dateStr,
      day: day.dayNumber,
      count,
      eligible,
      percentage: eligible > 0 ? Math.round((count / eligible) * 100) : null,
      isPerfect,
    };
  });

  return {
    daily,
    completedByHabit,
    eligibleByHabit,
    summary: {
      totalLogged,
      totalPossible,
      completionRate: totalPossible > 0 ? Math.round((totalLogged / totalPossible) * 100) : 0,
      bestDay,
      perfectDaysCount,
      currentActiveHabits: completedByHabit.size,
    },
  };
}
