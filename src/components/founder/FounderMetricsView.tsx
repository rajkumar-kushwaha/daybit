import type { FounderMetrics } from './types';

const number = new Intl.NumberFormat();
const date = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
const formatDate = (key: string) => date.format(new Date(`${key}T00:00:00Z`));

const featureLabels = {
  weekly_review: 'Weekly review',
  yearly_heatmap: 'Yearly heatmap',
  focus_mode: 'Focus mode',
  data_export: 'Data export',
} as const;

function Metric({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="daybit-panel p-3.5 sm:p-5">
      <dt className="text-xs font-medium text-[var(--daybit-muted)] sm:text-sm">{label}</dt>
      <dd className="mt-2 text-xl font-semibold tabular-nums sm:text-3xl">{typeof value === 'number' ? number.format(value) : value}</dd>
    </div>
  );
}

export function FounderMetricsView({ metrics }: { metrics: FounderMetrics }) {
  const max = Math.max(1, ...metrics.registrations.map(({ count }) => count));
  const registrations = metrics.registrations.reduce((sum, point) => sum + point.count, 0);

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="Registered accounts" value={metrics.registered} />
        <Metric label="Daily active" value={metrics.active.daily} />
        <Metric label="Weekly active" value={metrics.active.weekly} />
        <Metric label="Monthly active" value={metrics.active.monthly} />
      </dl>
      <p className="px-1 text-xs text-[var(--daybit-muted)]">Active accounts used the signed-in tracker online in the last 1, 7, or 30 UTC days. Collection started {metrics.startedOn}.</p>

      <section className="daybit-panel min-w-0 space-y-3 p-4 sm:p-5" aria-labelledby="founder-registrations">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="founder-registrations" className="daybit-section-title">New registrations</h2>
          <p className="text-sm text-[var(--daybit-muted)]">{number.format(registrations)} in the last 30 days</p>
        </div>
        <div className="overflow-x-auto pb-1">
          <ol className="flex h-28 items-end gap-0.5 sm:gap-1 border-b border-[var(--daybit-border)]">
            {metrics.registrations.map((point) => (
              <li key={point.date} className="flex h-full flex-1 items-end" title={`${point.date}: ${point.count}`}>
                <span className="sr-only">{point.date}: {point.count} registrations</span>
                <span aria-hidden="true" className="w-full rounded-t-sm bg-[var(--daybit-progress)]"
                  style={{ height: point.count === 0 ? 0 : `${Math.max(4, 100 * point.count / max)}%` }} />
              </li>
            ))}
          </ol>
        </div>
        <div className="flex justify-between text-xs text-[var(--daybit-muted)]">
          <span>{formatDate(metrics.registrations[0].date)}</span>
          <span>{formatDate(metrics.asOf)}</span>
        </div>
        <p className="text-xs text-[var(--daybit-muted)]">Counts reflect accounts that still exist.</p>
        <details className="border-t border-[var(--daybit-border)] pt-2 text-sm">
          <summary className="cursor-pointer rounded-md">Daily registration counts</summary>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 sm:grid-cols-3">
            {metrics.registrations.map((point) => (
              <div key={point.date} className="flex justify-between gap-2 border-b border-[var(--daybit-border)] py-1.5">
                <dt className="text-[var(--daybit-muted)]">{formatDate(point.date)}</dt>
                <dd className="tabular-nums">{number.format(point.count)}</dd>
              </div>
            ))}
          </dl>
        </details>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="daybit-panel min-w-0 space-y-3 p-4 sm:p-5" aria-labelledby="founder-retention">
          <h2 id="founder-retention" className="daybit-section-title">Retention</h2>
          <dl className="grid grid-cols-2 gap-3">
            {metrics.retention.map(({ days, returned, eligible }) => (
              <div key={days} className="rounded-lg bg-[var(--daybit-subtle)] p-3">
                <dt className="text-sm text-[var(--daybit-muted)]">Day {days}</dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums">{returned === null ? '—' : `${Math.round(100 * returned / eligible)}%`}</dd>
                <dd className="mt-1 text-xs text-[var(--daybit-muted)]">
                  {returned === null ? 'Needs 5 eligible accounts' : `${number.format(returned)} of ${number.format(eligible)} returned`}
                </dd>
              </div>
            ))}
          </dl>
          <p className="text-xs leading-relaxed text-[var(--daybit-muted)]">Measures a return on exactly day 7 or 30 after signup. Includes completed UTC days for accounts registered since collection began, within the 90-day reporting window.</p>
        </section>
        <section className="daybit-panel min-w-0 space-y-3 p-4 sm:p-5" aria-labelledby="founder-habits">
          <h2 id="founder-habits" className="daybit-section-title">Habit usage</h2>
          <dl className="divide-y divide-[var(--daybit-border)] text-sm">
            {[
              { label: 'Accounts with habits', value: metrics.habits.accounts },
              { label: 'Saved habits', value: metrics.habits.total },
              { label: 'Saved check-ins', value: metrics.habits.checkIns },
            ].map(({ label, value }) => (
              <div className="flex justify-between gap-3 py-2" key={label}>
                <dt className="text-[var(--daybit-muted)]">{label}</dt>
                <dd className="font-semibold tabular-nums">{value === null ? '—' : number.format(value)}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-[var(--daybit-muted)]">History totals appear when at least five accounts have habits.</p>
        </section>
      </div>

      <section className="daybit-panel space-y-3 p-4 sm:p-5" aria-labelledby="founder-features">
        <h2 id="founder-features" className="daybit-section-title">Feature usage</h2>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Object.entries(metrics.features).map(([key, count]) => (
            <div key={key} className="rounded-lg bg-[var(--daybit-subtle)] p-3">
              <dt className="text-xs text-[var(--daybit-muted)]">{featureLabels[key as keyof typeof featureLabels]}</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums">{count === null ? '<5' : number.format(count)}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-[var(--daybit-muted)]">Distinct signed-in accounts in the last 30 UTC days.</p>
      </section>
    </div>
  );
}
