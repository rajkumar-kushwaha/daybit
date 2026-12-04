import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { FeedbackFilter, FounderFeedbackPage } from './types';

export function FounderFeedback() {
  const [filter, setFilter] = useState<FeedbackFilter>('all');
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState<FounderFeedbackPage>();
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setPage(undefined);
    setError(false);
    void supabase.rpc('read_founder_feedback', { page_offset: offset, feedback_kind: filter })
      .abortSignal(controller.signal).then(({ data, error: failure }) => {
        if (controller.signal.aborted) return;
        if (failure) setError(true);
        else setPage(data as FounderFeedbackPage);
      });
    return () => controller.abort();
  }, [filter, offset]);

  return (
    <section className="daybit-panel min-w-0 space-y-3 p-4 sm:p-5" aria-labelledby="founder-feedback">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="founder-feedback" className="daybit-section-title">Submitted feedback</h2>
        <label className="text-sm">
          <span className="sr-only">Feedback type</span>
          <select className="daybit-secondary" value={filter} onChange={(event) => {
            setFilter(event.target.value as FeedbackFilter);
            setOffset(0);
          }}>
            <option value="all">All feedback</option>
            <option value="bug">Bug reports</option>
            <option value="feature">Feature requests</option>
          </select>
        </label>
      </div>
      {error && <p role="status" className="text-sm text-[var(--daybit-muted)]">Feedback is unavailable.</p>}
      {!error && !page && <p role="status" className="text-sm text-[var(--daybit-muted)]">Loading feedback…</p>}
      {page && page.items.length === 0 && <p className="text-sm text-[var(--daybit-muted)]">No submissions match this filter.</p>}
      {page && (
        <ul className="divide-y divide-[var(--daybit-border)]">
          {page.items.map((entry) => (
            <li key={entry.id} className="space-y-2 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-semibold">{entry.kind === 'bug' ? 'Bug report' : 'Feature request'}</p>
                <time className="text-xs text-[var(--daybit-muted)]" dateTime={entry.createdAt}>
                  {new Date(entry.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                </time>
              </div>
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{entry.message}</p>
            </li>
          ))}
        </ul>
      )}
      {(offset > 0 || page?.hasMore) && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setOffset(Math.max(0, offset - 20))} disabled={offset === 0} className="daybit-secondary disabled:opacity-50">Previous page</button>
          <button type="button" onClick={() => setOffset(offset + 20)} disabled={!page?.hasMore} className="daybit-secondary disabled:opacity-50">Next page</button>
        </div>
      )}
    </section>
  );
}
