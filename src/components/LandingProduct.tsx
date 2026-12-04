import { useRef, useState } from 'react';
import { ArrowLeft, BookOpen, CalendarDays, Check, ChevronRight, Droplets, Footprints, ListChecks, Lock, Table2, Target } from 'lucide-react';
import type { Habit } from '../types/habit';
import { getDaysForMonth, localDateKey } from '../utils/dateUtils';
import { calculateMonthlyAnalytics } from '../utils/habitAnalytics';
import { HabitWeeklyReview } from './HabitWeeklyReview';
import { HabitYearlyHeatmap } from './HabitYearlyHeatmap';

const sampleDate = new Date(2025, 10, 23, 12);
const sampleDay = localDateKey(sampleDate);
const month = getDaysForMonth(2025, 10, sampleDate);
const sampleHabits: Habit[] = [
  { id: 'read', name: 'Read 10 pages', category: 'Learning', emoji: 'book-open', color: '#9065aa', targetPerMonth: 24, createdAt: '2024-12-01', completions: {} },
  { id: 'walk', name: 'Take a walk', category: 'Fitness', emoji: 'footprints', color: '#b07538', targetPerMonth: 20, createdAt: '2024-12-01', completions: {} },
  { id: 'water', name: 'Drink a glass of water', category: 'Health', emoji: 'droplets', color: '#33809a', targetPerMonth: 26, createdAt: '2024-12-01', completions: {} },
].map((habit, index) => {
  const completions: Habit['completions'] = {};
  const day = new Date(2024, 11, 1, 12);
  for (let i = 0; day <= sampleDate; i++, day.setDate(day.getDate() + 1)) {
    const score = (i * 47 + (i % 9) * 13 + index * 21) % 100;
    if (score < 70 + index * 5 && i % 83 > 4) completions[localDateKey(day)] = true;
  }
  if (index === 2) delete completions[sampleDay];
  else completions[sampleDay] = true;
  return { ...habit, category: habit.category as Habit['category'], completions };
});
const icons = [BookOpen, Footprints, Droplets];
const views = [
  { id: 'today', label: 'Today', icon: ListChecks },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'table', label: 'Table', icon: Table2 },
  { id: 'focus', label: 'Focus', icon: Target },
] as const;
type View = typeof views[number]['id'];

function HabitCheck({ habit, index, onToggle }: { habit: Habit; index: number; onToggle: (id: string) => void }) {
  const Icon = icons[index];
  const done = Boolean(habit.completions[sampleDay]);
  return (
    <li>
      <button type="button" className="lp-check" onClick={() => onToggle(habit.id)} aria-pressed={done}>
        <span className={`lp-habit-icon lp-icon-${habit.id}`}><Icon size={17} aria-hidden="true" /></span>
        <span><strong>{habit.name}</strong><small>{habit.category}</small></span>
        <span className="lp-checkmark" aria-hidden="true">{done && <Check size={15} strokeWidth={2.8} />}</span>
      </button>
    </li>
  );
}

function MonthPreview({ view, habits }: { view: 'calendar' | 'table'; habits: Habit[] }) {
  const [habitId, setHabitId] = useState(habits[0].id);
  const habit = habits.find(({ id }) => id === habitId)!;
  const offset = (month[0].date.getDay() + 6) % 7;
  return (
    <div>
      <div className="lp-preview-heading">
        <div><h2>November 2025</h2><p>Month view</p></div>
        {view === 'calendar' && (
          <select aria-label="Calendar habit" value={habitId} onChange={(event) => setHabitId(event.target.value)}>
            {habits.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        )}
      </div>
      {view === 'calendar' ? (
        <div className="lp-calendar" aria-label={`November check-ins for ${habit.name}`}>
          {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((day) => <span className="lp-weekday" key={day}>{day}</span>)}
          {Array.from({ length: offset }, (_, i) => <span key={i} aria-hidden="true" />)}
          {month.map(({ dateStr, dayNumber, isFuture }) => (
            <span key={dateStr} data-done={Boolean(habit.completions[dateStr])} data-future={isFuture} aria-current={dateStr === sampleDay ? 'date' : undefined}>
              {dayNumber}<span className="sr-only">{isFuture ? ', future' : habit.completions[dateStr] ? ', complete' : ', incomplete'}</span>
            </span>
          ))}
        </div>
      ) : (
        <div className="lp-table-scroll" tabIndex={0} role="region" aria-label="Scrollable monthly check-in table">
          <table>
            <caption className="sr-only">Habit check-ins for November 2025</caption>
            <thead><tr><th scope="col">Habit</th>{month.map(({ dateStr, dayNumber }) => <th key={dateStr} scope="col">{dayNumber}</th>)}</tr></thead>
            <tbody>{habits.map((row) => (
              <tr key={row.id}><th scope="row">{row.name}</th>{month.map(({ dateStr, isFuture }) => (
                <td key={dateStr} data-done={Boolean(row.completions[dateStr])}>
                  <span aria-hidden="true">{row.completions[dateStr] ? '✓' : '·'}</span>
                  <span className="sr-only">{isFuture ? 'Future date' : row.completions[dateStr] ? 'Complete' : 'Incomplete'}</span>
                </td>
              ))}</tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function TrackerPreview() {
  const [view, setView] = useState<View>('today');
  const [habits, setHabits] = useState(sampleHabits);
  const todayButton = useRef<HTMLButtonElement>(null);
  const count = habits.filter(({ completions }) => completions[sampleDay]).length;

  function toggle(id: string) {
    setHabits((current) => current.map((habit) => habit.id === id
      ? { ...habit, completions: { ...habit.completions, [sampleDay]: !habit.completions[sampleDay] } }
      : habit));
  }

  return (
    <section className="lp-workspace" aria-label="Interactive DAYBIT preview">
      <div className="lp-windowbar">
        <span><img src="/icons/flame-emblem.png" alt="" width={23} height={23} /> Daybit workspace</span>
        <span className="lp-muted">Sample habits</span>
      </div>
      <div className="lp-workspace-body">
        <nav aria-label="Preview views" className="lp-preview-nav">
          {views.map(({ id, label, icon: Icon }) => (
            <button key={id} ref={id === 'today' ? todayButton : undefined} type="button" aria-pressed={view === id} onClick={() => setView(id)}><Icon size={16} aria-hidden="true" />{label}</button>
          ))}
        </nav>
        <div className="lp-preview-content">
          {view === 'calendar' || view === 'table' ? <MonthPreview view={view} habits={habits} /> : (
            <>
              <div className="lp-preview-heading">
                <div><h2>{view === 'focus' ? 'Focus mode' : 'Today’s checklist'}</h2><p>Sunday, November 23</p></div>
                {view === 'focus' ? (
                  <button type="button" className="lp-exit-focus" onClick={() => { setView('today'); todayButton.current?.focus(); }}><ArrowLeft size={15} aria-hidden="true" /> Exit focus</button>
                ) : <span className="lp-lock"><Lock size={13} aria-hidden="true" /> Today only</span>}
              </div>
              <div className="lp-progress">
                <span>Daily progress</span>
                <span aria-live="polite">{count} of {habits.length} done</span>
                <progress aria-label="Daily progress" value={count} max={habits.length} />
              </div>
              <ul className="lp-checklist">{habits.map((habit, index) => <HabitCheck key={habit.id} habit={habit} index={index} onToggle={toggle} />)}</ul>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export function LandingHeatmap() {
  return <HabitYearlyHeatmap habits={sampleHabits} today={sampleDate} />;
}

export function LandingReviews() {
  const { summary } = calculateMonthlyAnalytics(month, sampleHabits);
  return (
    <div className="lp-review-grid">
      <HabitWeeklyReview habits={sampleHabits} today={sampleDate} />
      <section className="daybit-panel lp-month-summary" aria-label="Sample monthly analytics">
        <h3>Monthly analytics</h3>
        <p>November 2025</p>
        <strong>{summary.completionRate}%</strong>
        <p>Completion through November 23</p>
        <progress aria-label="Monthly completion" value={summary.completionRate} max={100} />
        <div><span>{summary.totalLogged} check-ins</span><span>{summary.totalPossible} eligible</span></div>
      </section>
    </div>
  );
}

export function MobilePreview() {
  return (
    <section className="lp-phone" aria-label="Sample mobile layout">
      <div className="lp-phone-top"><img src="/icons/flame-emblem.png" alt="" width={26} height={26} /> Daybit</div>
      <div className="lp-phone-body">
        <h3>Today’s checklist</h3>
        <p>Sunday, November 23</p>
        <progress aria-label="Example daily progress" value={2} max={3} />
        <ul>{sampleHabits.map(({ id, name }, i) => <li key={id}><span>{name}</span>{i < 2 ? <Check size={17} aria-label="Complete" /> : <ChevronRight size={16} aria-label="Incomplete" />}</li>)}</ul>
      </div>
      <div className="lp-phone-nav"><span>Today</span><span>Month</span><span>Stats</span></div>
    </section>
  );
}
