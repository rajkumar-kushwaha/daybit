import type { Habit } from '../types/habit';

export type HabitExportFormat = 'csv' | 'json';

function csvCell(value: string | number | boolean | undefined): string {
  const text = String(value ?? '');
  // Spreadsheet applications may interpret values beginning with these characters as formulas.
  const safe = typeof value === 'string' && /^(?:\s*[=+@-]|[\t\r\n])/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function serializeHabitExport(habits: Habit[], format: HabitExportFormat): string {
  const records = habits.map(({ id, name, category, color, emoji, targetPerMonth, createdAt, description, completions }) => ({
    id, name, category, color, emoji, targetPerMonth, createdAt, description, completions,
  }));
  if (format === 'json') return JSON.stringify({ schemaVersion: 1, habits: records }, null, 2);

  const rows: (string | number | boolean | undefined)[][] = [[
    'habit_id', 'name', 'category', 'color', 'icon', 'target_per_month', 'created_at', 'description', 'date', 'completed',
  ]];
  for (const habit of records) {
    const values = [habit.id, habit.name, habit.category, habit.color, habit.emoji, habit.targetPerMonth, habit.createdAt, habit.description];
    const dates = Object.keys(habit.completions).sort();
    if (dates.length === 0) rows.push([...values, '', '']);
    for (const date of dates) rows.push([...values, date, habit.completions[date]]);
  }
  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

export function downloadHabitExport(habits: Habit[], format: HabitExportFormat, date: string) {
  const type = format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json';
  const file = new Blob([serializeHabitExport(habits, format)], { type });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = `daybit-habits-${date}.${format}`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
