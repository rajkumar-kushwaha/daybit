import { useState } from 'react';

export function FeedbackForm({ accountId, offline, onSignIn }: { accountId: string | undefined; offline: boolean; onSignIn: () => void }) {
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
    !accountId ? (
      <div>
        <p className="text-sm leading-6 text-[var(--daybit-muted)]">Sign in to report a bug or request a feature.</p>
        <button type="button" onClick={onSignIn} className="daybit-secondary mt-4 min-h-11">Sign In</button>
      </div>
    ) : (
      <form className="max-w-xl space-y-4" onSubmit={(event) => { event.preventDefault(); void send(); }}>
        <p className="text-sm leading-6 text-[var(--daybit-muted)]">Feedback goes to the Daybit maintainers. Leave out passwords and private habit details.</p>
        <label className="block text-sm font-medium">
          Type
          <select className="daybit-secondary mt-1.5 block min-h-11 w-full text-base sm:w-auto" value={kind} disabled={busy} onChange={(event) => setKind(event.target.value === 'feature' ? 'feature' : 'bug')}>
            <option value="bug">Bug report</option>
            <option value="feature">Feature request</option>
          </select>
        </label>
        <label className="block text-sm font-medium">
          Message
          <textarea
            className="mt-1.5 block min-h-28 w-full rounded-lg border border-[var(--daybit-border)] bg-[var(--daybit-panel)] p-2.5 text-base font-normal"
            value={message}
            minLength={10}
            maxLength={2000}
            required
            disabled={busy}
            onChange={(event) => setMessage(event.target.value)}
          />
        </label>
        {offline && <p role="status" className="text-sm text-[var(--daybit-muted)]">Reconnect to send feedback.</p>}
        <button type="submit" disabled={busy || offline || message.trim().length < 10} className="daybit-primary min-h-11 disabled:opacity-50">
          {busy ? 'Sending…' : 'Send feedback'}
        </button>
        {status && <p role="status" className="break-words text-sm">{status}</p>}
      </form>
    )
  );
}
