import type { Habit } from '../types/habit';
import type { CalendarDay } from '../utils/dateUtils';
import type { HabitStreak } from '../utils/habitAnalytics';
import type { HabitReorderHandlers } from './HabitReorderControls';

export interface HabitViewProps extends HabitReorderHandlers {
  habits: Habit[];
  streaks: Map<string, HabitStreak>;
  isReorderMode: boolean;
  canReorder: boolean;
  draggedHabitId: string | null;
  handleExitReorderMode: () => void;
  handleCellClick: (habitId: string, day: CalendarDay, isChecked: boolean) => Promise<void>;
  onEditHabit?: (habit: Habit) => void;
  onDeleteHabit: (habitId: string) => void;
  onOpenAddModal: () => void;
}
