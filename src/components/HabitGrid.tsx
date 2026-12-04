import React, { useRef, useEffect, useState } from 'react';
import { useHabitReorder } from '../hooks/useHabitReorder';
import {
  ListChecks,
  Lock,
  Unlock,
  Calendar,
  Table2,
  Target,
} from 'lucide-react';
import { Habit, HabitCategory } from '../types/habit';
import type { CalendarDay } from '../utils/dateUtils';
import type { HabitStreak, MonthlyAnalytics } from '../utils/habitAnalytics';
import { TodayHabitList } from './TodayHabitList';
import { MonthlyHabitCards } from './MonthlyHabitCards';
import { HabitSpreadsheet } from './HabitSpreadsheet';

interface HabitGridProps {
  habits: Habit[];
  days: CalendarDay[];
  analytics: MonthlyAnalytics;
  todayDay: CalendarDay;
  todayMonthAnalytics: MonthlyAnalytics;
  todayMonthDays: CalendarDay[];
  streaks: Map<string, HabitStreak>;
  onToggleHabit: (habitId: string, dateStr: string) => Promise<boolean>;
  onEditHabit?: (habit: Habit) => void;
  onDeleteHabit: (habitId: string) => void;
  onReorderHabits?: (reorderedHabits: Habit[]) => void | Promise<boolean>;
  isReorderMode?: boolean;
  onExitReorderMode?: () => void;
  categories: HabitCategory[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  onOpenAddModal: () => void;
  focusMode?: boolean;
  initialView?: 'today' | 'grid';
  activeView?: 'today' | 'cards' | 'table' | 'grid';
  onViewChange?: (view: 'today' | 'cards' | 'table' | 'grid') => void;
}

export type HabitViewMode = 'today' | 'cards' | 'table';

const ACCOUNTABILITY_LOCK_KEY = 'daybit_accountability_lock_v1';

export const HabitGrid: React.FC<HabitGridProps> = ({
  habits,
  days,
  analytics,
  todayDay,
  todayMonthAnalytics,
  todayMonthDays,
  streaks,
  onToggleHabit,
  onEditHabit,
  onDeleteHabit,
  onReorderHabits,
  isReorderMode: controlledIsReorderMode,
  onExitReorderMode,
  categories,
  selectedCategory,
  onSelectCategory,
  onOpenAddModal,
  focusMode = false,
  initialView,
  activeView: controlledActiveView,
  onViewChange,
}) => {
  // Saved format preference for monthly tracking: 'cards' or 'table'
  const [gridFormat, setGridFormat] = useState<'cards' | 'table'>(() => {
    try {
      const saved = localStorage.getItem('daybit_grid_format_preference');
      if (saved === 'cards' || saved === 'table') return saved;
    } catch {
      // ignore
    }
    return 'cards';
  });

  // Internal active view: defaults to 'today' on phones (<640px) or saved preference on desktop
  const [internalView, setInternalView] = useState<HabitViewMode>(() => {
    if (initialView) return initialView === 'grid' ? gridFormat : 'today';
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      return 'today';
    }
    try {
      const saved = localStorage.getItem('daybit_active_view');
      if (saved === 'today' || saved === 'cards' || saved === 'table') return saved;
    } catch {
      // ignore
    }
    return 'cards';
  });

  // ── Drag & Drop Habit Reordering State ──
  const [internalIsReorderMode, setInternalIsReorderMode] = useState<boolean>(false);
  const isReorderMode = controlledIsReorderMode !== undefined ? controlledIsReorderMode : internalIsReorderMode;

  const handleExitReorderMode = () => {
    setInternalIsReorderMode(false);
    onExitReorderMode?.();
  };

  const gridRef = useRef<HTMLDivElement>(null);

  // Resolve current effective view
  const effectiveView: HabitViewMode = (() => {
    if (focusMode) return 'today';
    if (controlledActiveView) {
      if (controlledActiveView === 'grid') return gridFormat;
      return controlledActiveView;
    }
    return internalView;
  })();
  const { displayedHabits, handlePointerDown, handleReorderKey, announcement } =
    useHabitReorder(habits, gridRef, effectiveView, Boolean(isReorderMode && onReorderHabits), onReorderHabits);

  const handleSelectView = (view: HabitViewMode) => {
    setInternalView(view);
    if (view === 'cards' || view === 'table') {
      setGridFormat(view);
      try {
        localStorage.setItem('daybit_grid_format_preference', view);
      } catch {
        // ignore
      }
    }
    try {
      localStorage.setItem('daybit_active_view', view);
    } catch {
      // ignore
    }
    if (onViewChange) {
      onViewChange(view);
    }
  };

  // Accountability Lock state: when true, only today's habits can be edited
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(ACCOUNTABILITY_LOCK_KEY);
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });

  const toggleLock = () => {
    setIsLocked((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(ACCOUNTABILITY_LOCK_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const tableContainerRef = useRef<HTMLDivElement>(null);
  const todayThRef = useRef<HTMLTableCellElement>(null);

  const monthContainsToday = days.some((day) => day.isToday);

  const [{ canScrollTableLeft, canScrollTableRight }, setTableEdges] = useState({
    canScrollTableLeft: false,
    canScrollTableRight: true,
  });

  const updateTableScrollMetrics = () => {
    const table = tableContainerRef.current;
    if (!table) return;
    const canScrollTableLeft = table.scrollLeft > 10;
    const canScrollTableRight = table.scrollLeft < table.scrollWidth - table.clientWidth - 15;
    setTableEdges((edges) => edges.canScrollTableLeft === canScrollTableLeft
      && edges.canScrollTableRight === canScrollTableRight
      ? edges
      : { canScrollTableLeft, canScrollTableRight });
  };

  const scrollTableByDays = (deltaDays: number) => {
    if (tableContainerRef.current) {
      const dayColWidth = window.innerWidth < 640 ? 36 : 38;
      tableContainerRef.current.scrollBy({
        left: deltaDays * dayColWidth,
        behavior: 'smooth',
      });
    }
  };

  // Function to smoothly scroll table to the 'Today' column
  const scrollToToday = (behavior: ScrollBehavior = 'smooth') => {
    if (todayThRef.current && tableContainerRef.current) {
      const container = tableContainerRef.current;
      const todayEl = todayThRef.current;
      const stickyColWidth = container.querySelector('thead th')?.getBoundingClientRect().width ?? 0;
      const summaryWidth = window.matchMedia('(min-width: 1024px)').matches
        ? Array.from(container.querySelectorAll('[data-pinned-summary]')).reduce((total, cell) => total + cell.getBoundingClientRect().width, 0)
        : 0;
      const visibleWidth = Math.max(0, container.clientWidth - stickyColWidth - summaryWidth);
      const targetScroll = Math.max(
        0,
        todayEl.offsetLeft - stickyColWidth - visibleWidth / 2 + todayEl.clientWidth / 2
      );
      container.scrollTo({ left: targetScroll, behavior });
      setTimeout(updateTableScrollMetrics, 100);
    }
  };

  // Auto-scroll to today column when mounted or month changes, and update metrics
  useEffect(() => {
    if (effectiveView === 'table') {
      const timer = setTimeout(() => {
        if (monthContainsToday) scrollToToday('smooth');
        updateTableScrollMetrics();
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [days, monthContainsToday, effectiveView]);

  useEffect(() => {
    const handleResize = () => updateTableScrollMetrics();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleCellClick = async (habitId: string, day: CalendarDay, isCurrentlyChecked: boolean) => {
    if (day.isFuture || (isLocked && !day.isToday)) return;
    const saved = await onToggleHabit(habitId, day.dateStr);
    if (!saved || isCurrentlyChecked) return;

    // Celebration is optional. A failed effect must not affect a saved check-in.
    void import('canvas-confetti').then(({ default: confetti }) => confetti({
      particleCount: day.isToday ? 12 : 8,
      spread: 32,
      ticks: 75,
      origin: { y: 0.7 },
      colors: ['#087657', '#58c9a3', '#b77925'],
      disableForReducedMotion: true,
    })).catch(() => {});
  };

  const viewProps = {
    habits: displayedHabits, streaks, isReorderMode, handleExitReorderMode,
    handlePointerDown, handleReorderKey, handleCellClick, onEditHabit, onDeleteHabit, onOpenAddModal,
    canReorder: Boolean(isReorderMode && onReorderHabits),
  };
  const { count: todayCompletedCount, eligible: todayEligibleCount, percentage: todayPercentage } =
    todayMonthAnalytics.daily[todayDay.dayNumber - 1];

  return (
    <div ref={gridRef} className={`daybit-panel min-w-0 overflow-hidden ${isReorderMode ? 'habit-reorder-grid' : ''}`}>
      <span className="sr-only" role="status">{announcement}</span>
      {/* ─────────────────────────────────────────────────────────────
          STREAMLINED GRID TOOLBAR (VIEW SWITCHER + CATEGORIES + LOCK)
      ───────────────────────────────────────────────────────────── */}
      {!focusMode && <div className="bg-[var(--daybit-subtle)] border-b border-[var(--daybit-border)] text-xs">
        {/* Desktop Toolbar (>= sm) */}
        <div className="hidden sm:flex items-center justify-between gap-3 px-4 py-2">
          {/* Left: 1-Click View Switcher (Today, Cards, Table) + Inline Category Filters */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Unified 3-Way Segmented Control */}
            <div className="flex items-center gap-1 bg-slate-200/70 dark:bg-slate-950/80 p-0.5 rounded-xl border border-slate-200/80 dark:border-slate-800/80">
              {/* 1. Today Checklist Button */}
              <button
                type="button"
                onClick={() => handleSelectView('today')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-bold text-xs transition-all duration-150 cursor-pointer ${
                  effectiveView === 'today'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Today's Daily Ritual Checklist"
              >
                <ListChecks className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Today</span>
                {todayEligibleCount > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300">
                    {todayCompletedCount}/{todayEligibleCount}
                  </span>
                )}
              </button>

              {/* 2. Calendar View Button */}
              <button
                type="button"
                onClick={() => handleSelectView('cards')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-bold text-xs transition-all duration-150 cursor-pointer ${
                  effectiveView === 'cards'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Calendar View (Monthly Habit Heatmap)"
              >
                <Calendar className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />
                <span>Calendar</span>
              </button>

              {/* 3. Table View Button */}
              <button
                type="button"
                onClick={() => handleSelectView('table')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-bold text-xs transition-all duration-150 cursor-pointer ${
                  effectiveView === 'table'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Spreadsheet Table View"
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>Table</span>
              </button>
            </div>

            <div className="h-4 w-px bg-slate-200 dark:bg-slate-800" />

            {/* Inline Category Filter Chips */}
            <div className="flex items-center gap-1 overflow-x-auto py-0.5 scrollbar-none no-scrollbar touch-pan-x">
              <button
                type="button"
                onClick={() => onSelectCategory('all')}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-all duration-150 active:scale-95 shrink-0 cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'bg-emerald-700 text-white dark:bg-emerald-900 dark:text-emerald-100'
                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                All
              </button>
              {categories.map((cat) => (
                <button
                  type="button"
                  key={cat}
                  onClick={() => onSelectCategory(cat)}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-150 active:scale-95 shrink-0 cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-emerald-700 text-white dark:bg-emerald-900 dark:text-emerald-100 font-bold'
                      : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Right: Accountability Lock Button & Quick Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={toggleLock}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all duration-200 active:scale-95 cursor-pointer border shadow-2xs ${
                isLocked
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-300/80 dark:border-emerald-800/70 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/40'
                  : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300/80 dark:border-amber-800/70 hover:bg-amber-100/80 dark:hover:bg-amber-900/40'
              }`}
              title={
                isLocked
                  ? 'Currently Locked: Only today is editable. Click to unlock past days.'
                  : 'Currently Unlocked: Past days can be edited. Click to lock.'
              }
            >
              {isLocked ? (
                <>
                  <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="font-bold">Locked</span>
                  <span className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 font-medium">
                    (Today Only)
                  </span>
                </>
              ) : (
                <>
                  <Unlock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span className="font-bold">Unlocked</span>
                  <span className="text-[10px] text-amber-700/80 dark:text-amber-300/80 font-medium">
                    (Edit Past)
                  </span>
                </>
              )}
            </button>

            {monthContainsToday && effectiveView === 'table' && (
              <button
                type="button"
                onClick={() => scrollToToday('smooth')}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/90 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-emerald-300 dark:hover:border-emerald-700/60 shadow-2xs transition-colors duration-150 active:scale-95 cursor-pointer"
                title={`Center view on Today (${todayDay.dayOfWeek}, ${todayDay.dateStr})`}
              >
                <Target className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Today</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Toolbar (< sm) */}
        <div className="flex sm:hidden flex-col gap-2 p-2.5">
          {/* Scrollable Category Chips Ribbon (Never wraps, full width, no scrollbar!) */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none no-scrollbar touch-pan-x py-1 px-0.5 select-none scroll-smooth">
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className={`px-3.5 py-1 rounded-full text-xs font-bold transition-all duration-150 active:scale-95 shrink-0 cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-emerald-600 text-white shadow-xs shadow-emerald-600/25'
                  : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700/80'
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                type="button"
                key={cat}
                onClick={() => onSelectCategory(cat)}
                className={`px-3.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-150 active:scale-95 shrink-0 cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-emerald-600 text-white shadow-xs shadow-emerald-600/25 font-bold'
                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700/80'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Sub-row for Month view on mobile: Format Switcher + Lock + Today */}
          {effectiveView !== 'today' && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
              {/* Calendar vs Table format switch */}
              <div className="flex items-center gap-1 bg-slate-200/80 dark:bg-slate-950 p-0.5 rounded-lg border border-slate-200/80 dark:border-slate-800/80">
                <button
                  type="button"
                  onClick={() => handleSelectView('cards')}
                  className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                    effectiveView === 'cards'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                  title="Calendar View"
                >
                  <Calendar className="w-3 h-3 text-indigo-500 dark:text-indigo-400" />
                  <span>Calendar</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectView('table')}
                  className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                    effectiveView === 'table'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                  title="Spreadsheet Table View"
                >
                  <Table2 className="w-3 h-3" />
                  <span>Table</span>
                </button>
              </div>

              {/* Right: Today Centering + Lock Toggle */}
              <div className="flex items-center gap-1.5">
                {monthContainsToday && effectiveView === 'table' && (
                  <button
                    type="button"
                    onClick={() => scrollToToday('smooth')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/90 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-emerald-600 dark:hover:text-emerald-400 shadow-2xs transition-colors duration-150 active:scale-95 cursor-pointer"
                    title={`Center view on Today (${todayDay.dayOfWeek}, ${todayDay.dateStr})`}
                  >
                    <Target className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    <span>Today</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={toggleLock}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all active:scale-95 cursor-pointer ${
                    isLocked
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300/80 dark:border-emerald-800'
                      : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300/80 dark:border-amber-800'
                  }`}
                  title={isLocked ? 'Only today editable' : 'Past days editable'}
                >
                  {isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  <span>{isLocked ? 'Locked' : 'Unlocked'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>}

      {effectiveView === 'today' ? (
        <TodayHabitList
          {...viewProps}
          todayDay={todayDay}
          focusMode={focusMode}
          todayMonthAnalytics={todayMonthAnalytics}
          daysInTodayMonth={todayMonthDays.length}
          todayCompletedCount={todayCompletedCount}
          todayEligibleCount={todayEligibleCount}
          todayPercentage={todayPercentage}
        />
      ) : effectiveView === 'cards' ? (
        <MonthlyHabitCards {...viewProps} days={days} analytics={analytics} isLocked={isLocked} />
      ) : (
        <HabitSpreadsheet
          {...viewProps}
          days={days}
          analytics={analytics}
          dailyTotals={analytics.daily}
          isLocked={isLocked}
          tableContainerRef={tableContainerRef}
          todayThRef={todayThRef}
          updateTableScrollMetrics={updateTableScrollMetrics}
          canScrollTableLeft={canScrollTableLeft}
          canScrollTableRight={canScrollTableRight}
          scrollTableByDays={scrollTableByDays}
        />
      )}
    </div>
  );
};
