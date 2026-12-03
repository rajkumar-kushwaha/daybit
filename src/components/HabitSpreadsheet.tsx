import { Check, Trash2, Pencil, Flame, Plus, ChevronLeft, ChevronRight } from 'lucide-react';
import type { RefObject } from 'react';
import type { CalendarDay } from '../utils/dateUtils';
import type { DailyAnalytics, MonthlyAnalytics } from '../utils/habitAnalytics';
import { HabitIcon } from './HabitIcon';
import { HabitReorderBanner, HabitReorderHandle } from './HabitReorderControls';
import type { HabitViewProps } from './habitViewProps';

interface Props extends HabitViewProps {
  days: CalendarDay[];
  analytics: MonthlyAnalytics;
  dailyTotals: DailyAnalytics[];
  isLocked: boolean;
  tableContainerRef: RefObject<HTMLDivElement>;
  todayThRef: RefObject<HTMLTableCellElement>;
  updateTableScrollMetrics: () => void;
  canScrollTableLeft: boolean;
  canScrollTableRight: boolean;
  scrollTableByDays: (days: number) => void;
}

export function HabitSpreadsheet({
  habits,
  streaks,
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
  dailyTotals,
  isLocked,
  tableContainerRef,
  todayThRef,
  updateTableScrollMetrics,
  canScrollTableLeft,
  canScrollTableRight,
  scrollTableByDays,
}: Props) {
  return (
    <div className="relative group/table space-y-2.5">
      {/* Reorder Mode Active Banner */}
      {canReorder && <HabitReorderBanner onDone={handleExitReorderMode} />}

      <div
        ref={tableContainerRef}
        onScroll={updateTableScrollMetrics}
        className="overflow-x-auto relative scrollbar-none no-scrollbar touch-pan-x block"
      >
        <table className="w-full border-collapse text-left text-xs">
          {/* Table Header: Column headers & Dates */}
          <thead>
            <tr className="bg-slate-100/90 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200 border-b border-slate-200/90 dark:border-slate-800 divide-x divide-slate-200/80 dark:divide-slate-800 select-none">

              {/* Sticky Column: Contains "+ Add Habit" button */}
              <th className={`sticky left-0 z-20 bg-slate-100 dark:bg-slate-900 px-2 sm:px-3 py-2 w-[210px] min-w-[210px] max-w-[210px] sm:w-auto sm:min-w-[270px] sm:max-w-none font-semibold text-slate-700 dark:text-slate-100 transition-shadow duration-200 ${
                canScrollTableLeft
                  ? 'shadow-[3px_0_8px_-2px_rgba(0,0,0,0.12)] dark:shadow-[3px_0_8px_-2px_rgba(0,0,0,0.6)]'
                  : 'shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] dark:shadow-[2px_0_5px_-2px_rgba(0,0,0,0.5)]'
              }`}>
                <div className="flex items-center justify-between gap-2">
                  <button
                    onClick={onOpenAddModal}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:scale-95 shadow-xs transition-all cursor-pointer"
                    title="Create a new habit"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span className="hidden xs:inline">Add Habit</span>
                    <span className="xs:hidden">Add</span>
                  </button>
                  <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 font-semibold hidden sm:inline">
                    {habits.length} habits
                  </span>
                </div>
              </th>

            {/* Day Columns (High-Density 2-Tier Header, with solid pill on Today) */}
            {days.map((day) => (
              <th
                key={day.dateStr}
                ref={day.isToday ? todayThRef : undefined}
                className={`px-1 pt-1.5 pb-1 text-center min-w-[36px] sm:min-w-[38px] max-w-[42px] transition-colors ${
                  day.isToday
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/40'
                    : day.isWeekend
                    ? 'bg-slate-100/60 dark:bg-slate-950/40'
                    : 'hover:bg-slate-200/50 dark:hover:bg-slate-800/60'
                }`}
                title={`${day.fullDayName}, ${day.dateStr}`}
              >
                <div className="flex flex-col items-center justify-center">
                  {day.isToday ? (
                    <div className="w-full py-1 px-0.5 rounded-lg bg-emerald-600 text-white shadow-xs flex flex-col items-center">
                      <span className="text-[9px] uppercase font-bold tracking-tight leading-normal text-emerald-100">
                        {day.dayOfWeek}
                      </span>
                      <span className="text-xs font-black leading-tight mt-0.5">
                        {day.dayNumber}
                      </span>
                    </div>
                  ) : (
                    <>
                      <span
                        className={`text-[9px] uppercase tracking-tight leading-normal ${
                          day.isWeekend
                            ? 'text-slate-500 dark:text-slate-400 font-bold'
                            : 'text-slate-400 dark:text-slate-500 font-medium'
                        }`}
                      >
                        {day.dayOfWeek}
                      </span>
                      <span
                        className={`text-xs font-extrabold leading-tight mt-0.5 ${
                          day.isWeekend
                            ? 'text-slate-700 dark:text-slate-300'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {day.dayNumber}
                      </span>
                    </>
                  )}
                </div>
              </th>
            ))}

            {/* Monthly Stats Columns (Pinned Right on sm+ screens) */}
            <th className="sm:sticky sm:right-[134px] sm:z-20 px-3 py-2 text-center w-[92px] min-w-[92px] max-w-[92px] font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-900 border-l border-slate-200/80 dark:border-slate-800 sm:shadow-[-2px_0_5px_-2px_rgba(0,0,0,0.06)] dark:sm:shadow-[-2px_0_5px_-2px_rgba(0,0,0,0.5)]">
              Progress
            </th>
            <th className="sm:sticky sm:right-[68px] sm:z-20 px-2 py-2 text-center w-[66px] min-w-[66px] max-w-[66px] font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-900 border-l border-slate-200/80 dark:border-slate-800">
              Streak
            </th>
            <th className="sm:sticky sm:right-0 sm:z-20 px-1 py-2 text-center w-[68px] min-w-[68px] max-w-[68px] font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-900 border-l border-slate-200/80 dark:border-slate-800">
              Actions
            </th>
          </tr>
        </thead>

        {/* Table Body: Habits Rows */}
        <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
          {habits.length === 0 ? (
            <tr>
              <td
                colSpan={days.length + 4}
                className="px-6 py-14 text-center"
              >
                <div className="flex flex-col items-center gap-2">
                  <span className="text-3xl">📋</span>
                  <p className="font-bold text-slate-800 dark:text-slate-100 text-sm">No habits to show</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-[200px] leading-relaxed">
                    Add your first habit to start tracking your streaks.
                  </p>
                </div>
              </td>
            </tr>
          ) : (
            habits.map((habit, rowIndex) => {
              const completedDaysInMonth = analytics.completedByHabit.get(habit.id) ?? 0;
              const target = habit.targetPerMonth || days.length;
              const completionPercentage = Math.min(Math.round((completedDaysInMonth / target) * 100), 100);
              const streak = streaks.get(habit.id)?.current ?? 0;

              return (
                <tr
                  key={habit.id}
                  data-habit-id={habit.id}
                  className={`transition-all duration-200 ease-out divide-x divide-slate-200/70 dark:divide-slate-800/80 group ${
                    draggedHabitId === habit.id
                      ? 'bg-indigo-100/90 dark:bg-indigo-950/80 shadow-md ring-2 ring-indigo-500/40 z-20'
                      : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                  }`}
                >
                  {/* Sticky Habit Label Cell */}
                  <td className={`sticky left-0 z-10 bg-white dark:bg-[#0f1422] group-hover:bg-slate-50 dark:group-hover:bg-[#182032] px-2 sm:px-3 py-2 w-[210px] min-w-[210px] max-w-[210px] sm:w-auto sm:min-w-[270px] sm:max-w-none transition-all duration-150 ease-in-out ${
                    canScrollTableLeft
                      ? 'shadow-[3px_0_8px_-2px_rgba(0,0,0,0.12)] dark:shadow-[3px_0_8px_-2px_rgba(0,0,0,0.6)]'
                      : 'shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] dark:shadow-[2px_0_5px_-2px_rgba(0,0,0,0.5)]'
                  }`}>
                    <div className="flex items-center space-x-1.5 sm:space-x-2">
                      {/* Reorder Drag Handle only visible in Reorder Mode */}
                      {canReorder ? (
                        <HabitReorderHandle
                          habit={habit}
                          handlePointerDown={handlePointerDown}
                          handleReorderKey={handleReorderKey}
                          iconClassName="w-3.5 h-3.5"
                          className={`touch-none cursor-grab active:cursor-grabbing p-1 rounded-md transition-all shrink-0 select-none ${
                            draggedHabitId === habit.id
                              ? 'bg-indigo-600 text-white shadow-sm scale-110'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200/80 dark:border-slate-700/80'
                          }`}
                        />
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500 font-mono text-[10px] w-3 text-right font-medium hidden sm:inline-block">
                          {rowIndex + 1}
                        </span>
                      )}
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 shadow-2xs"
                        style={{ backgroundColor: `${habit.color}15`, border: `1px solid ${habit.color}40` }}
                      >
                        <HabitIcon name={habit.emoji} color={habit.color} className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-slate-900 dark:text-white text-xs leading-snug break-words">
                          {habit.name}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span
                            className="inline-block text-[9px] font-bold px-2 py-0.5 rounded-md"
                            style={{
                              color: habit.color,
                              backgroundColor: `${habit.color}18`,
                            }}
                          >
                            {habit.category}
                          </span>
                          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono hidden sm:inline">
                            {target}d
                          </span>
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Interactive Checkbox Day Cells (Clean block cells) */}
                  {days.map((day) => {
                    const isChecked = Boolean(habit.completions[day.dateStr]);
                    const isCellDisabled = day.isFuture || (isLocked && !day.isToday);

                    return (
                      <td
                        key={day.dateStr}
                        onClick={() => handleCellClick(habit.id, day, isChecked)}
                        className={`p-0 text-center select-none transition-colors ${
                          isCellDisabled ? 'cursor-not-allowed' : 'cursor-pointer'
                        } ${
                          day.isToday
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/35 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/50'
                            : day.isFuture
                            ? 'bg-slate-50/20 dark:bg-slate-950/20 opacity-35'
                            : day.isWeekend
                            ? 'bg-slate-100/30 dark:bg-slate-950/30 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                            : 'hover:bg-slate-100/60 dark:hover:bg-slate-800/40'
                        }`}
                        title={`${habit.name} on ${day.dayOfWeek}, ${day.dateStr}: ${
                          isChecked ? 'Completed' : 'Pending'
                        }${
                          day.isToday
                            ? ' • Today'
                            : day.isFuture
                            ? ' • Future (Locked)'
                            : isLocked
                            ? ' • Past (Locked)'
                            : ' • Past (Editable)'
                        }`}
                      >
                        <div className="w-full h-10 flex items-center justify-center">
                          {isChecked ? (
                            <div
                              className={`w-6 h-6 rounded-md flex items-center justify-center text-white transition-all duration-150 ease-in-out ${
                                isCellDisabled ? 'opacity-85' : 'transform hover:scale-105 active:scale-95'
                              }`}
                              style={{
                                backgroundColor: habit.color,
                                boxShadow: `0 2px 6px ${habit.color}40`,
                              }}
                            >
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                            </div>
                          ) : (
                            <div
                              className={`w-6 h-6 rounded-md border flex items-center justify-center transition-all duration-150 ease-in-out ${
                                isCellDisabled
                                  ? 'border-slate-200 dark:border-slate-800/80 opacity-40'
                                  : 'border-slate-300 dark:border-slate-700 group-hover:border-slate-400 dark:group-hover:border-slate-600 hover:border-emerald-500 dark:hover:border-emerald-400 hover:bg-emerald-50/80 dark:hover:bg-emerald-950/40'
                              }`}
                            >
                              {day.isToday ? (
                                <span className="opacity-0 hover:opacity-40 text-[10px] font-bold text-emerald-500 dark:text-emerald-400">
                                  ✓
                                </span>
                              ) : isCellDisabled ? (
                                <span className="text-[7px] text-slate-300 dark:text-slate-600 select-none">
                                  •
                                </span>
                              ) : (
                                <span className="opacity-0 hover:opacity-40 text-[10px] font-bold text-slate-400">
                                  ✓
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                    );
                  })}

                  {/* Monthly Progress Cell */}
                  <td className="sm:sticky sm:right-[134px] sm:z-10 bg-white dark:bg-[#0f1422] group-hover:bg-slate-50 dark:group-hover:bg-[#182032] px-2.5 py-2 text-center w-[92px] min-w-[92px] max-w-[92px] border-l border-slate-200/80 dark:border-slate-800 sm:shadow-[-2px_0_5px_-2px_rgba(0,0,0,0.06)] dark:sm:shadow-[-2px_0_5px_-2px_rgba(0,0,0,0.5)] transition-colors duration-150 ease-in-out">
                    <div className="flex flex-col items-center">
                      <div className="flex items-center justify-between w-full text-[11px] font-mono font-bold text-slate-800 dark:text-slate-200">
                        <span>{completedDaysInMonth}/{target}</span>
                        <span className="text-slate-500 dark:text-slate-400">{completionPercentage}%</span>
                      </div>
                      <div className="w-full bg-slate-200 dark:bg-slate-800 h-1 rounded-full mt-1 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500 ease-in-out"
                          style={{
                            width: `${completionPercentage}%`,
                            backgroundColor: habit.color,
                          }}
                        />
                      </div>
                    </div>
                  </td>

                  {/* Streak Count Cell */}
                  <td className="sm:sticky sm:right-[68px] sm:z-10 bg-white dark:bg-[#0f1422] group-hover:bg-slate-50 dark:group-hover:bg-[#182032] px-2 py-2 text-center font-mono w-[66px] min-w-[66px] max-w-[66px] border-l border-slate-200/80 dark:border-slate-800 transition-colors duration-150 ease-in-out">
                    <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-700/60 shadow-2xs">
                      <Flame className="w-3 h-3 text-amber-500 fill-amber-500" />
                      <span>{streak}</span>
                    </div>
                  </td>

                  {/* Action Cell (Edit + Delete) */}
                  <td className="sm:sticky sm:right-0 sm:z-10 bg-white dark:bg-[#0f1422] group-hover:bg-slate-50 dark:group-hover:bg-[#182032] px-1 py-2 text-center w-[68px] min-w-[68px] max-w-[68px] border-l border-slate-200/80 dark:border-slate-800 transition-colors duration-150 ease-in-out">
                    <div className="flex items-center justify-center gap-0.5">
                      {onEditHabit && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditHabit(habit);
                          }}
                          className="p-1 text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/40 active:scale-90 transition-all duration-150 cursor-pointer"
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
                          if (window.confirm(`Delete habit "${habit.name}"?`)) {
                            onDeleteHabit(habit.id);
                          }
                        }}
                        className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 active:scale-90 transition-all duration-150 cursor-pointer"
                        title="Delete habit"
                        aria-label="Delete habit"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })
          )}

          {/* Bottom Summary Rows */}
          {habits.length > 0 && (
            <>
              {/* Daily Completed Count Row */}
              <tr className="bg-slate-100/90 dark:bg-slate-900/95 font-bold border-t-2 border-slate-300 dark:border-slate-700 divide-x divide-slate-200/80 dark:divide-slate-800 select-none">
                <td className={`sticky left-0 z-10 bg-slate-100 dark:bg-slate-900 px-3 py-2 text-slate-800 dark:text-slate-200 text-xs transition-shadow duration-200 ${
                  canScrollTableLeft
                    ? 'shadow-[3px_0_8px_-2px_rgba(0,0,0,0.12)] dark:shadow-[3px_0_8px_-2px_rgba(0,0,0,0.6)]'
                    : 'shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] dark:shadow-[2px_0_5px_-2px_rgba(0,0,0,0.5)]'
                }`}>
                  <div className="flex items-center space-x-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    <span>Completed</span>
                  </div>
                </td>

                {dailyTotals.map((stat, i) => (
                  <td
                    key={`total-${days[i].dateStr}`}
                    className={`p-0 text-center text-xs font-mono font-extrabold ${
                      stat.isPerfect
                        ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                        : days[i].isToday
                        ? 'bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400'
                        : stat.count > 0
                        ? 'text-slate-800 dark:text-slate-200'
                        : 'text-slate-400 dark:text-slate-600'
                    }`}
                  >
                    <div className="w-full h-8 flex items-center justify-center">
                      {stat.eligible > 0 ? stat.count : '—'}
                    </div>
                  </td>
                ))}

                <td className="sm:sticky sm:right-[134px] sm:z-10 bg-slate-100 dark:bg-slate-900 px-2 py-2 text-center text-slate-700 dark:text-slate-300 font-mono text-xs border-l border-slate-200/80 dark:border-slate-800">
                  Total
                </td>
                <td className="sm:sticky sm:right-[68px] sm:z-10 bg-slate-100 dark:bg-slate-900 px-2 py-2 text-center text-slate-500 dark:text-slate-400 text-xs border-l border-slate-200/80 dark:border-slate-800">
                  —
                </td>
                <td className="sm:sticky sm:right-0 sm:z-10 bg-slate-100 dark:bg-slate-900 px-2 py-2 border-l border-slate-200/80 dark:border-slate-800 w-[68px] min-w-[68px] max-w-[68px]" />
              </tr>

              {/* Daily Success % Row */}
              <tr className="bg-slate-50/90 dark:bg-slate-950/80 text-[11px] font-semibold divide-x divide-slate-200/70 dark:divide-slate-800/80 select-none">
                <td className={`sticky left-0 z-10 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-slate-600 dark:text-slate-400 transition-shadow duration-200 ${
                  canScrollTableLeft
                    ? 'shadow-[3px_0_8px_-2px_rgba(0,0,0,0.12)] dark:shadow-[3px_0_8px_-2px_rgba(0,0,0,0.6)]'
                    : 'shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] dark:shadow-[2px_0_5px_-2px_rgba(0,0,0,0.5)]'
                }`}>
                  <div className="flex items-center space-x-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                    <span>Success %</span>
                  </div>
                </td>

                {dailyTotals.map((stat, i) => (
                  <td
                    key={`pct-${days[i].dateStr}`}
                    className={`p-0 text-center font-mono ${
                      stat.isPerfect
                        ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                        : days[i].isToday
                        ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                        : (stat.percentage ?? 0) > 0
                        ? 'text-slate-600 dark:text-slate-300'
                        : 'text-slate-400 dark:text-slate-600'
                    }`}
                  >
                    <div className="w-full h-7 flex items-center justify-center">
                      {stat.percentage === null ? '—' : `${stat.percentage}%`}
                    </div>
                  </td>
                ))}

                <td className="sm:sticky sm:right-[134px] sm:z-10 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 text-center text-slate-600 dark:text-slate-400 font-mono border-l border-slate-200/80 dark:border-slate-800">
                  Avg
                </td>
                <td className="sm:sticky sm:right-[68px] sm:z-10 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 text-center text-slate-400 border-l border-slate-200/80 dark:border-slate-800">
                  —
                </td>
                <td className="sm:sticky sm:right-0 sm:z-10 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 border-l border-slate-200/80 dark:border-slate-800 w-[68px] min-w-[68px] max-w-[68px]" />
              </tr>
            </>
          )}
        </tbody>
      </table>
    </div>

    {/* Floating Hover Navigation Arrows & Subtle Horizon Edge Hint */}
    {canScrollTableLeft && (
      <button
        type="button"
        onClick={() => scrollTableByDays(-7)}
        className="hidden sm:flex absolute left-[215px] sm:left-[275px] top-1/2 -translate-y-1/2 z-30 w-8 h-8 rounded-full items-center justify-center bg-white/95 dark:bg-slate-800/95 text-slate-700 dark:text-slate-200 shadow-md border border-slate-200/90 dark:border-slate-700 hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-slate-700 dark:hover:text-emerald-400 hover:scale-110 active:scale-95 transition-all opacity-0 group-hover/table:opacity-100 cursor-pointer backdrop-blur-xs"
        title="Scroll 1 week back"
        aria-label="Scroll 1 week back"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
    )}

    {canScrollTableRight && (
      <>
        {/* Subtle Right Edge Fade Hint (tells user more days exist to the right) */}
        <div className="pointer-events-none absolute top-0 bottom-0 right-0 sm:right-[226px] w-6 bg-gradient-to-l from-slate-400/15 dark:from-black/40 to-transparent z-15 transition-opacity duration-200" />

        <button
          type="button"
          onClick={() => scrollTableByDays(7)}
          className="hidden sm:flex absolute right-2 sm:right-[234px] top-1/2 -translate-y-1/2 z-30 w-8 h-8 rounded-full items-center justify-center bg-white/95 dark:bg-slate-800/95 text-slate-700 dark:text-slate-200 shadow-md border border-slate-200/90 dark:border-slate-700 hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-slate-700 dark:hover:text-emerald-400 hover:scale-110 active:scale-95 transition-all opacity-0 group-hover/table:opacity-100 cursor-pointer backdrop-blur-xs"
          title="Scroll 1 week forward"
          aria-label="Scroll 1 week forward"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </>
    )}
  </div>
  );
}
