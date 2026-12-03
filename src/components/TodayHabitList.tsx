import { Check, CheckCircle2, Trash2, Pencil, Flame, Plus } from 'lucide-react';
import type { CalendarDay } from '../utils/dateUtils';
import type { MonthlyAnalytics } from '../utils/habitAnalytics';
import { HabitIcon } from './HabitIcon';
import { HabitReorderBanner, HabitReorderHandle } from './HabitReorderControls';
import type { HabitViewProps } from './habitViewProps';

interface Props extends HabitViewProps {
  todayDay: CalendarDay;
  todayMonthAnalytics: MonthlyAnalytics;
  daysInTodayMonth: number;
  todayCompletedCount: number;
  todayEligibleCount: number;
  todayPercentage: number | null;
}

export function TodayHabitList({
  habits,
  streaks,
  isReorderMode,
  canReorder,
  draggedHabitId,
  handleExitReorderMode,
  handlePointerDown,
  handleReorderKey,
  handleCellClick,
  onEditHabit,
  onDeleteHabit,
  onOpenAddModal,
  todayDay,
  todayMonthAnalytics,
  daysInTodayMonth,
  todayCompletedCount,
  todayEligibleCount,
  todayPercentage,
}: Props) {
  return (
    <div className="p-3.5 sm:p-6 space-y-3">
        <>
          {/* Daily Hero Banner */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-500/10 via-teal-500/5 to-transparent dark:from-emerald-950/40 dark:via-teal-950/20 dark:to-transparent border border-emerald-500/20 dark:border-emerald-800/40 p-4 sm:p-5 shadow-xs">
            <div className="flex items-center justify-between gap-3 mb-2.5">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
                  {todayDay.fullDayName} · {todayDay.dateStr}
                </p>
                {todayCompletedCount === todayEligibleCount && todayEligibleCount > 0 ? (
                  <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-0.5 tracking-tight flex items-center gap-1.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 stroke-[2.5] inline-block shrink-0" />
                    <span>All Done Today!</span>
                  </h3>
                ) : (
                  <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-0.5 tracking-tight">
                    {todayEligibleCount - todayCompletedCount} {todayEligibleCount - todayCompletedCount === 1 ? 'habit' : 'habits'} remaining
                  </h3>
                )}
              </div>
              <div className="text-right shrink-0">
                <span className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400">
                  {todayPercentage ?? 0}%
                </span>
                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  {todayCompletedCount} of {todayEligibleCount} done
                </p>
              </div>
            </div>

            {/* Smooth Progress Bar */}
            <div className="w-full bg-slate-200/80 dark:bg-slate-800/80 h-2 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500 ease-out shadow-xs shadow-emerald-500/50"
                style={{
                  width: `${todayPercentage ?? 0}%`,
                }}
              />
            </div>
          </div>

          {/* Reorder Mode Active Banner */}
          {canReorder && <HabitReorderBanner onDone={handleExitReorderMode} />}

          {/* Habit Cards */}
          {habits.length === 0 ? (
            <div className="text-center py-14 px-6 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30">
              <div className="text-4xl mb-3">🌱</div>
              <p className="font-bold text-slate-800 dark:text-slate-100 text-base mb-1">No habits yet</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-5 max-w-[220px] mx-auto leading-relaxed">
                Add your first habit and start building a streak today!
              </p>
              <button
                onClick={onOpenAddModal}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 active:scale-95 transition-all cursor-pointer shadow-md shadow-emerald-600/25"
              >
                <Plus className="w-4 h-4" />
                <span>Add Your First Habit</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {habits.map((habit) => {
                const isChecked = Boolean(habit.completions[todayDay.dateStr]);
                const streak = streaks.get(habit.id)?.current ?? 0;
                const completedDaysInMonth = todayMonthAnalytics.completedByHabit.get(habit.id) ?? 0;
                const target = habit.targetPerMonth || daysInTodayMonth;

                return (
                  <div
                    key={`today-card-${habit.id}`}
                    data-habit-id={habit.id}
                    onClick={() => {
                      if (isReorderMode) return;
                      handleCellClick(habit.id, todayDay, isChecked);
                    }}
                    className={`group relative flex items-center justify-between gap-3 px-3 py-3 sm:px-4 sm:py-3.5 rounded-2xl border select-none transition-all duration-200 ease-out ${
                      isReorderMode
                        ? draggedHabitId === habit.id
                          ? 'scale-[1.03] shadow-xl border-indigo-500 bg-indigo-50/90 dark:bg-indigo-950/80 ring-2 ring-indigo-500/50 z-20 transition-transform duration-100'
                          : 'border-indigo-200/90 dark:border-indigo-800/80 bg-white dark:bg-[#121829] shadow-xs'
                        : isChecked
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/35 border-emerald-300/70 dark:border-emerald-800/60 shadow-xs shadow-emerald-500/5 hover:bg-emerald-50 dark:hover:bg-emerald-950/45 hover:border-emerald-400 cursor-pointer'
                        : 'bg-white dark:bg-[#121829] border-slate-200 dark:border-slate-800/90 hover:border-emerald-500/40 dark:hover:border-emerald-500/40 shadow-xs hover:shadow-md cursor-pointer'
                    }`}
                  >
                    {/* Left: Reorder Handle (when in Reorder Mode) OR Circle Checkbox (Normal) + Icon + Name */}
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                      {canReorder ? (
                        /* ── REORDER CONTROLS: Only Clean Drag Handle ── */
                        <HabitReorderHandle
                          habit={habit}
                          handlePointerDown={handlePointerDown}
                          handleReorderKey={handleReorderKey}
                          iconClassName="w-4 h-4"
                          className={`touch-none cursor-grab active:cursor-grabbing w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center transition-all shrink-0 select-none ${
                            draggedHabitId === habit.id
                              ? 'bg-indigo-600 text-white shadow-md scale-110'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200/90 dark:border-slate-700/90'
                          }`}
                        />
                      ) : (
                        /* ── NORMAL MODE: Circle Checkbox ── */
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCellClick(habit.id, todayDay, isChecked);
                          }}
                          className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 cursor-pointer ${
                            isChecked
                              ? 'scale-105'
                              : 'border-2 border-slate-300 dark:border-slate-600 hover:border-emerald-500 dark:hover:border-emerald-400'
                          }`}
                          style={
                            isChecked
                              ? {
                                  backgroundColor: habit.color,
                                  boxShadow: `0 0 0 3px ${habit.color}25, 0 2px 10px ${habit.color}40`,
                                }
                              : undefined
                          }
                          title={isChecked ? 'Mark pending' : 'Mark completed'}
                          aria-label={`Toggle habit ${habit.name}`}
                        >
                          {isChecked && (
                            <Check className="w-4 h-4 text-white stroke-[3.5] animate-check-pop" />
                          )}
                        </button>
                      )}

                      {/* Habit Icon in squircle */}
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 shadow-2xs"
                        style={{
                          backgroundColor: `${habit.color}15`,
                          border: `1px solid ${habit.color}35`,
                        }}
                      >
                        <HabitIcon name={habit.emoji} color={habit.color} className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                      </div>

                      {/* Title & Metadata */}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm sm:text-base font-bold transition-colors duration-200 leading-snug break-words text-slate-900 dark:text-white">
                          {habit.name}
                        </p>

                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          {/* Category tag */}
                          <span
                            className="inline-block text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-md whitespace-nowrap"
                            style={{
                              color: habit.color,
                              backgroundColor: `${habit.color}18`,
                            }}
                          >
                            {habit.category}
                          </span>

                          {/* Monthly progress */}
                          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold whitespace-nowrap">
                            {completedDaysInMonth}/{target}d
                          </span>

                          {isChecked && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100/90 dark:bg-emerald-950/70 px-2 py-0.5 rounded-md transition-all animate-fade-in">
                              <Check className="w-3 h-3 stroke-[3]" />
                              <span>Done</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: Streak & Actions (Edit + Delete) */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      {streak > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border border-amber-200/80 dark:border-amber-800/60 shadow-2xs">
                          <Flame className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                          <span>{streak}d</span>
                        </span>
                      )}

                      {/* Edit habit action */}
                      {onEditHabit && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditHabit(habit);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 active:scale-90 transition-all cursor-pointer"
                          title={`Edit "${habit.name}"`}
                          aria-label="Edit habit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Delete habit action */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm(`Delete "${habit.name}"?`)) {
                            onDeleteHabit(habit.id);
                          }
                        }}
                        className="p-1.5 rounded-lg text-slate-300 dark:text-slate-600 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 active:scale-90 transition-all cursor-pointer"
                        title="Delete habit"
                        aria-label="Delete habit"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
    </div>
  );
}
