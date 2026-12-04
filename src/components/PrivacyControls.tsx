import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';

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
  const opener = useRef<HTMLButtonElement | null>(null);
  const restoreFocus = useRef(false);
  const selected = action ? choices[action] : undefined;
  const blocked = action !== 'guest' && (offline || (action === 'data' && !accountReady));

  useLayoutEffect(() => {
    if (action || busy || !restoreFocus.current) return;
    restoreFocus.current = false;
    opener.current?.focus();
  }, [action, busy]);

  function dismissConfirmation() {
    restoreFocus.current = true;
    setAction(undefined);
    setConfirmation('');
  }

  async function confirm() {
    if (!action || blocked || busy || confirmation !== selected?.phrase) return;
    setBusy(true);
    setStatus(undefined);
    try {
      await onDelete(action, confirmation);
      dismissConfirmation();
      setStatus('Habit data deleted.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Deletion could not be confirmed. Check your connection and account, refresh, and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="divide-y divide-[var(--daybit-border)] border-y border-[var(--daybit-border)]">
        {[{ label: 'Privacy Policy', url: '/privacy' }, { label: 'Terms', url: '/terms' }].map(({ label, url }) => (
          <a key={url} href={url} className="flex min-h-12 items-center justify-between gap-2 rounded-md px-1 text-sm font-medium hover:text-[var(--daybit-progress)] motion-safe:transition-colors">
            {label}
            <ChevronRight size={17} strokeWidth={1.75} className="text-[var(--daybit-muted)]" aria-hidden="true" />
          </a>
        ))}
      </div>
      <section aria-labelledby="settings-danger-zone" className="mt-7 rounded-xl border border-rose-200 p-4 dark:border-rose-900/80 sm:p-5">
        <h4 id="settings-danger-zone" className="font-semibold tracking-tight text-rose-700 dark:text-rose-300">Danger zone</h4>
        <p className="mt-1 text-sm leading-6 text-[var(--daybit-muted)]">Deletion is permanent. Export your habit history first if you want to keep a copy.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {(signedIn ? ['data', 'account'] as const : ['guest'] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              aria-expanded={action === kind}
              aria-controls="settings-delete-confirmation"
              className="daybit-secondary min-h-11 text-rose-700 disabled:opacity-50 dark:text-rose-300"
              disabled={busy}
              onClick={(event) => {
                opener.current = event.currentTarget;
                setAction(kind);
                setConfirmation('');
                setStatus(undefined);
              }}
            >{choices[kind].label}</button>
          ))}
        </div>
        <div id="settings-delete-confirmation" hidden={!selected}>
          {selected && (
            <div className="mt-4 space-y-3 border-t border-rose-200 pt-4 text-sm leading-6 dark:border-rose-900/80">
              <p>{selected.detail}</p>
              {action !== 'guest' && <p className="text-[var(--daybit-muted)]">Other browsers may retain an offline copy until they reconnect or their site data is cleared.</p>}
              {blocked && <p role="status">Reconnect and load your account before deleting cloud data.</p>}
              <label className="block">
                Type <strong>{selected.phrase}</strong> to confirm
                <input
                  key={action}
                  autoFocus
                  className="mt-1 block min-h-11 w-full rounded-lg border border-[var(--daybit-border)] bg-[var(--daybit-panel)] px-3 text-base"
                  value={confirmation}
                  autoComplete="off"
                  disabled={busy}
                  onChange={(event) => setConfirmation(event.target.value)}
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy || blocked || confirmation !== selected.phrase} onClick={() => void confirm()} className="min-h-11 rounded-lg bg-rose-700 px-3.5 py-2 text-left text-sm font-semibold text-white enabled:hover:bg-rose-800 disabled:opacity-50 motion-safe:transition-colors">
                  {busy ? 'Deleting…' : selected.label + ' permanently'}
                </button>
                <button type="button" disabled={busy} className="daybit-quiet min-h-11" onClick={dismissConfirmation}>Cancel</button>
              </div>
            </div>
          )}
        </div>
        {status && <p role="status" className="mt-3 text-sm leading-6 text-[var(--daybit-text)]">{status}</p>}
      </section>
    </>
  );
}
