import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';

export function TrackerDialog({ title, onClose, fullScreen = false, wide = false, children }: {
  title: string;
  onClose: () => void;
  fullScreen?: boolean;
  wide?: boolean;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={heading}
      onClose={onClose}
      className={fullScreen
        ? 'm-0 h-dvh max-h-none w-full max-w-none overflow-y-auto bg-[var(--daybit-page)] text-[var(--daybit-text)]'
        : `daybit-panel m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] overflow-y-auto text-[var(--daybit-text)] backdrop:bg-slate-950/55 ${wide ? 'max-w-2xl' : 'max-w-md'}`}
    >
      <div className={fullScreen ? 'mx-auto max-w-2xl px-4 py-5 pb-safe sm:px-6 sm:pt-8' : 'p-5'}>
        <div className={`flex items-center justify-between gap-3 ${wide ? 'sticky top-0 z-10 -mx-5 -mt-5 mb-3 border-b border-[var(--daybit-border)] bg-[var(--daybit-panel)] px-5 py-3' : 'mb-4'}`}>
          <h2 id={heading} className="daybit-section-title">{title}</h2>
          <button type="button" autoFocus className="daybit-secondary shrink-0" onClick={() => dialog.current?.close()}>
            {fullScreen ? 'Exit focus' : 'Close'}
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
