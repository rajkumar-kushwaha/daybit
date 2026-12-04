import { useState } from 'react';

export function FeedbackForm({ accountId, offline }: { accountId: string | undefined; offline: boolean }) {
  const [kind, setKind] = useState<'bug' | 'feature'>('bug');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function send() {
    if (!accountId || offline || busy || message.trim().length < 10) return;
    setBusy(true);
    setStatus(undefined);
    try {
      const { submitFeedback } = await import('../lib/supabase');
      const reference = await submitFeedback(accountId, kind, message.trim());
      setStatus(`Feedback received. Reference: ${reference}.`);
      setMessage('');
    } catch (error) {
      setStatus(typeof error === 'object' && error !== null && 'code' in error && error.code === 'P0001'
        ? 'You’ve reached the feedback limit for now. Try again later.'
        : 'Feedback could not be sent. Your message is still here.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="settings-feedback" className="space-y-2.5 border-t border-[var(--daybit-border)] py-4">
      <h3 id="settings-feedback" className="text-base font-semibold tracking-tight">Feedback</h3>
      {!accountId ? <p className="text-sm text-[var(--daybit-muted)]">Sign in above to report a bug or request a feature.</p> : (
        <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void send(); }}>
          <p className="text-sm text-[var(--daybit-muted)]">Feedback goes to the Daybit maintainers. Leave out passwords and private habit details.</p>
          <label className="flex flex-wrap items-center gap-2 text-sm">
            Type
            <select className="daybit-secondary" value={kind} disabled={busy} onChange={(event) => setKind(event.target.value === 'feature' ? 'feature' : 'bug')}>
              <option value="bug">Bug report</option>
              <option value="feature">Feature request</option>
            </select>
          </label>
          <label className="block text-sm">
            Message
            <textarea
              className="mt-1 block min-h-24 w-full rounded-lg border border-[var(--daybit-border)] bg-[var(--daybit-panel)] p-2.5"
              value={message}
              minLength={10}
              maxLength={2000}
              required
              disabled={busy}
              onChange={(event) => setMessage(event.target.value)}
            />
          </label>
          {offline && <p className="text-sm">Reconnect to send feedback.</p>}
          <button type="submit" disabled={busy || offline || message.trim().length < 10} className="daybit-secondary disabled:opacity-50">
            {busy ? 'Sending…' : 'Send feedback'}
          </button>
          {status && <p role="status" className="break-words text-sm">{status}</p>}
        </form>
      )}
    </section>
  );
}
