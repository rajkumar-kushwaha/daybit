import type { HabitExportFormat } from '../utils/habitExport';

export function HabitExportControls({ signedIn, ready, onExport }: {
  signedIn: boolean;
  ready: boolean;
  onExport: (format: HabitExportFormat) => void;
}) {
  return (
    <>
      <p className="mb-3 text-sm text-[var(--daybit-muted)]">
        {ready
          ? signedIn ? 'Download this account’s habits and history available on this device.' : 'Download habits and history from this browser’s guest workspace.'
          : 'Load your account’s habits before exporting.'}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="daybit-secondary disabled:opacity-50" disabled={!ready} onClick={() => onExport('csv')}>Download CSV</button>
        <button type="button" className="daybit-secondary disabled:opacity-50" disabled={!ready} onClick={() => onExport('json')}>Download JSON</button>
      </div>
    </>
  );
}
