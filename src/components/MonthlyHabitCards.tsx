import { Check, Trash2, Pencil, Flame, Lock, Unlock, Plus } from 'lucide-react';
import type { CalendarDay } from '../utils/dateUtils';
import type { MonthlyAnalytics } from '../utils/habitAnalytics';
import { HabitIcon } from './HabitIcon';
import { HabitReorderBanner, HabitReorderHandle } from './HabitReorderControls';
import type { HabitViewProps } from './habitViewProps';

interface Props extends HabitViewProps {
  days: CalendarDay[];
  analytics: MonthlyAnalytics;
  isLocked: boolean;
}

export function MonthlyHabitCards({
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
  days,
  analytics,
  isLocked,
}: Props) {
  return (
    <div className="p-3.5 sm:p-5">
          {/* Reorder Mode Active Banner */}
          {canReorder && <HabitReorderBanner onDone={handleExitReorderMode} className="mb-3.5" />}

          {habits.length === 0 ? (
            <div className="text-center py-14 px-6 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30">
              <div className="text-4xl mb-3">📅</div>
              <p className="font-bold text-slate-800 dark:text-slate-100 text-base mb-1">Nothing to track yet</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-5 max-w-[220px] mx-auto leading-relaxed">
                Add habits to see your monthly progress grid here.
              </p>
              <button
                onClick={onOpenAddModal}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 active:scale-95 transition-all cursor-pointer shadow-md shadow-emerald-600/25"
              >
                <Plus className="w-4 h-4" />
                <span>Add Habit</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
              {(() => {
                const firstDayOfWeekIndex = days.length > 0 ? (days[0].date.getDay() + 6) % 7 : 0;
                const totalSlots = firstDayOfWeekIndex + days.length;
                const trailingSlots = (7 - (totalSlots % 7)) % 7;

                return habits.map((habit) => {
                  const completedDaysInMonth = analytics.completedByHabit.get(habit.id) ?? 0;
                  const target = habit.targetPerMonth || days.length;
                  const streak = streaks.get(habit.id)?.current ?? 0;
                  const completionPercentage = Math.min(Math.round((completedDaysInMonth / target) * 100), 100);

                  return (
                    <div
                      key={`matrix-card-${habit.id}`}
                      data-habit-id={habit.id}
                      className={`rounded-xl border p-3.5 sm:p-4 select-none transition-colors space-y-3 ${
                        isReorderMode
                          ? draggedHabitId === habit.id
                            ? 'scale-[1.03] shadow-xl border-indigo-500 bg-indigo-50/90 dark:bg-indigo-950/80 ring-2 ring-indigo-500/50 z-20 transition-transform duration-100'
                            : 'border-indigo-200/90 dark:border-indigo-800/80 bg-white dark:bg-[#121829] shadow-xs'
                          : 'border-[var(--daybit-border)] bg-[var(--daybit-panel)]'
                      }`}
                    >
                      {/* Card Header: Reorder Handle (in Reorder Mode), Icon, Name, Category, Streak & Actions */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {/* Reorder Drag Handle only visible in Reorder Mode */}
                          {canReorder && (
                            <HabitReorderHandle
                              habit={habit}
                              handlePointerDown={handlePointerDown}
                              handleReorderKey={handleReorderKey}
                              iconClassName="w-3.5 h-3.5"
                              className={`touch-none cursor-grab active:cursor-grabbing p-1.5 rounded-lg transition-all shrink-0 select-none ${
                                draggedHabitId === habit.id
                                  ? 'bg-indigo-600 text-white shadow-md scale-110'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200/80 dark:border-slate-700/80'
                              }`}
                            />
                          )}
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-2xs"
                            style={{
                              backgroundColor: `${habit.color}15`,
                              border: `1px solid ${habit.color}35`,
                            }}
                          >
                            <HabitIcon name={habit.emoji} color={habit.color} className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h4 className="font-bold text-sm text-slate-900 dark:text-white break-words leading-snug">
                              {habit.name}
                            </h4>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span
                                className="text-[9px] font-bold px-2 py-0.5 rounded-md whitespace-nowrap"
                                style={{
                                  color: habit.color,
                                  backgroundColor: `${habit.color}18`,
                                }}
                              >
                                {habit.category}
                              </span>
                              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold whitespace-nowrap">
                                {completedDaysInMonth}/{target}d ({completionPercentage}%)
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Streak, Edit & Delete */}
                        <div className="flex items-center gap-1 shrink-0">
                          {streak > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border border-amber-200/80 dark:border-amber-800/60 shadow-2xs">
                              <Flame className="w-3 h-3 fill-amber-500 text-amber-500" />
                              <span>{streak}d</span>
                            </span>
                          )}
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
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Mini Habit Monthly Progress Bar */}
                      <div className="w-full bg-slate-100 dark:bg-slate-800/80 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${completionPercentage}%`,
                            backgroundColor: habit.color,
                          }}
                        />
                      </div>

                      {/* Calendar Month Grid */}
                      <div className="pt-1">
                        {/* Weekday Header Row (Mon - Sun) */}
                        <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center mb-1.5 select-none">
                          {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((wd, i) => (
                            <span
                              key={wd}
                              className={`text-[9px] sm:text-[10px] font-bold tracking-tight uppercase ${
                                i >= 5
                                  ? 'text-amber-600/70 dark:text-amber-400/60'
                                  : 'text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              {wd}
                            </span>
                          ))}
                        </div>

                        {/* Aligned Calendar Day Tiles */}
                        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                          {/* Leading empty spacer slots */}
                          {Array.from({ length: firstDayOfWeekIndex }).map((_, idx) => (
                            <div
                              key={`empty-start-${habit.id}-${idx}`}
                              className="h-8 sm:h-9 rounded-md pointer-events-none select-none opacity-0"
                              aria-hidden="true"
                            />
                          ))}

                          {/* Days of Month */}
                          {days.map((day) => {
                            const isChecked = Boolean(habit.completions[day.dateStr]);
                            const isCellDisabled = day.isFuture || (isLocked && !day.isToday);

                            return (
                              <button
                                type="button"
                                key={`grid-cell-${habit.id}-${day.dateStr}`}
                                onClick={() => handleCellClick(habit.id, day, isChecked)}
                                disabled={isCellDisabled}
                                aria-pressed={isChecked}
                                aria-label={`${habit.name}, ${day.dateStr}`}
                                aria-current={day.isToday ? 'date' : undefined}
                                className={`h-8 sm:h-9 rounded-md flex flex-col items-center justify-center transition-colors relative select-none ${day.isToday ? 'ring-1 ring-inset ring-[var(--daybit-progress)]' : ''} ${
                                  isChecked
                                    ? isCellDisabled
                                      ? 'text-slate-950 dark:text-slate-50 font-semibold cursor-not-allowed'
                                      : 'text-slate-950 dark:text-slate-50 font-semibold cursor-pointer'
                                    : day.isToday
                                    ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-200 font-black hover:bg-emerald-200/70 dark:hover:bg-emerald-900/50 hover:scale-105 active:scale-95 cursor-pointer'
                                    : day.isFuture
                                    ? 'bg-slate-50/40 dark:bg-slate-900/30 border border-dashed border-slate-200/80 dark:border-slate-800/60 text-slate-400/70 dark:text-slate-600 font-medium cursor-default'
                                    : isLocked
                                    ? 'bg-slate-100/80 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/50 text-slate-500 dark:text-slate-400 font-semibold cursor-not-allowed'
                                    : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold shadow-2xs hover:border-emerald-500 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/40 hover:text-emerald-700 dark:hover:text-emerald-300 cursor-pointer'
                                }`}
                                style={
                                  isChecked
                                    ? {
                                        backgroundColor: `color-mix(in srgb, ${habit.color} 25%, var(--daybit-panel))`,
                                      }
                                    : undefined
                                }
                                title={`${habit.name} on ${day.fullDayName}, ${day.dateStr}: ${
                                  isChecked ? 'Completed' : 'Pending'
                                }${
                                  day.isToday
                                    ? ' • Today (Click to toggle)'
                                    : day.isFuture
                                    ? ' • Future'
                                    : isLocked
                                    ? ' • History Locked (Unlock in toolbar to edit)'
                                    : ' • Past (Click to toggle)'
                                }`}
                              >
                                <span className="text-[11px] sm:text-xs font-bold leading-none">
                                  {day.dayNumber}
                                </span>
                                {isChecked && <Check className="absolute right-0.5 top-0.5 size-2.5" aria-hidden="true" />}
                              </button>
                            );
                          })}

                          {/* Trailing empty spacer slots */}
                          {Array.from({ length: trailingSlots }).map((_, idx) => (
                            <div
                              key={`empty-end-${habit.id}-${idx}`}
                              className="h-8 sm:h-9 rounded-md pointer-events-none select-none opacity-0"
                              aria-hidden="true"
                            />
                          ))}
                        </div>
                      </div>

                      {/* Card Footer: Lock Mode Context Strip */}
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[10px] select-none">
                        {isLocked ? (
                          <>
                            <span className="flex items-center gap-1 text-slate-400 dark:text-slate-500 font-medium">
                              <Lock className="w-2.5 h-2.5 text-emerald-600/70 dark:text-emerald-400/70" />
                              <span>History Locked</span>
                            </span>
                            <span className="text-slate-400 dark:text-slate-500">
                              Only today editable
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="flex items-center gap-1 text-amber-700 dark:text-amber-400 font-bold">
                              <Unlock className="w-2.5 h-2.5" />
                              <span>Flexible Edit</span>
                            </span>
                            <span className="text-amber-600 dark:text-amber-400 font-medium">
                              Click any day to edit
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
        )}
      </div>
  );
}
