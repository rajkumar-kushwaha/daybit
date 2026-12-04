import { useState } from 'react';

type Deletion = 'guest' | 'data' | 'account';

const choices = {
  guest: { label: 'Delete browser habit data', phrase: 'DELETE BROWSER DATA', detail: 'Removes guest habits, check-ins, and older habit recovery data from this browser.' },
  data: { label: 'Delete synced habit data', phrase: 'DELETE HABIT DATA', detail: 'Removes this account’s synced habits, check-ins, and older queued changes. Your account and submitted feedback stay available.' },
  account: { label: 'Delete account', phrase: 'DELETE ACCOUNT', detail: 'Removes your Daybit account, synced habits, check-ins, and submitted feedback. Guest habits stay separate.' },
};

export function PrivacyControls({ signedIn, accountReady, offline, onDelete }: {
  signedIn: boolean;
  accountReady: boolean;
  offline: boolean;
  onDelete: (kind: Deletion, phrase: string) => Promise<void>;
}) {
  const [action, setAction] = useState<Deletion>();
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string>();
  const selected = action ? choices[action] : undefined;
  const blocked = action !== 'guest' && (offline || (action === 'data' && !accountReady));

  async function confirm() {
    if (!action || blocked || busy || confirmation !== selected?.phrase) return;
    setBusy(true);
    setStatus(undefined);
    try {
      await onDelete(action, confirmation);
      setAction(undefined);
      setConfirmation('');
      setStatus('Habit data deleted.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Deletion could not be confirmed. Check your connection and account, refresh, and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="settings-privacy" className="space-y-3 border-t border-[var(--daybit-border)] py-4">
      <h3 id="settings-privacy" className="text-base font-semibold tracking-tight">Privacy and data</h3>
      <div className="flex flex-wrap gap-3 text-sm">
        <a className="underline" href="/privacy">Privacy Policy</a>
        <a className="underline" href="/terms">Terms</a>
      </div>
      <div className="flex flex-wrap gap-2">
        {(signedIn ? ['data', 'account'] as const : ['guest'] as const).map((kind) => (
          <button
            key={kind}
            type="button"
            className="daybit-secondary text-rose-700 dark:text-rose-300 disabled:opacity-50"
            disabled={busy}
            onClick={() => { setAction(kind); setConfirmation(''); setStatus(undefined); }}
          >{choices[kind].label}</button>
        ))}
      </div>
      {selected && (
        <div className="space-y-3 rounded-lg border border-rose-300 p-3 text-sm dark:border-rose-800">
          <p>{selected.detail} This can’t be undone. Export a copy first if you want to keep your history.</p>
          {action !== 'guest' && <p className="text-[var(--daybit-muted)]">Other browsers may retain an offline copy until they reconnect or their site data is cleared.</p>}
          {blocked && <p role="status">Reconnect and load your account before deleting cloud data.</p>}
          <label className="block">
            Type <strong>{selected.phrase}</strong> to confirm
            <input
              className="mt-1 w-full rounded-md border border-[var(--daybit-border)] bg-[var(--daybit-panel)] px-2.5 py-2"
              value={confirmation}
              autoComplete="off"
              disabled={busy}
              onChange={(event) => setConfirmation(event.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || blocked || confirmation !== selected.phrase} onClick={() => void confirm()} className="daybit-secondary text-rose-700 disabled:opacity-50 dark:text-rose-300">
              {busy ? 'Deleting…' : selected.label + ' permanently'}
            </button>
            <button type="button" disabled={busy} className="daybit-quiet" onClick={() => setAction(undefined)}>Cancel</button>
          </div>
        </div>
      )}
      {status && <p role="status" className="text-sm text-[var(--daybit-muted)]">{status}</p>}
    </section>
  );
}
