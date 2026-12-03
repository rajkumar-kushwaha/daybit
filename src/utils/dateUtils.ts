export interface CalendarDay {
  date: Date;
  dateStr: string; // YYYY-MM-DD
  dayNumber: number; // 1 - 31
  dayOfWeek: string; // 'M', 'T', 'W', etc. or 'Mon'
  fullDayName: string; // 'Monday'
  isToday: boolean;
  isWeekend: boolean;
  isFuture: boolean;
}

export function formatDateStr(year: number, month: number, day: number): string {
  const y = year.toString();
  const m = (month + 1).toString().padStart(2, '0');
  const d = day.toString().padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function localDateKey(date: Date): string {
  return formatDateStr(date.getFullYear(), date.getMonth(), date.getDate());
}

export function getCalendarDay(date: Date, today = date): CalendarDay {
  const dateStr = localDateKey(date);
  const todayStr = localDateKey(today);
  const dayOfWeek = date.getDay();
  const shortNames = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const fullNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return {
    date,
    dateStr,
    dayNumber: date.getDate(),
    dayOfWeek: shortNames[dayOfWeek],
    fullDayName: fullNames[dayOfWeek],
    isToday: dateStr === todayStr,
    isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
    isFuture: dateStr > todayStr,
  };
}

export function getDaysForMonth(year: number, month: number, today = new Date()): CalendarDay[] {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: daysInMonth }, (_, index) =>
    getCalendarDay(new Date(year, month, index + 1), today),
  );
}

export function getMonthName(monthIndex: number): string {
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  return months[monthIndex];
}
