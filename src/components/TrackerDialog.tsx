import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { DaybitBrand } from './DaybitBrand';

export function TrackerDialog({ title, onClose, fullScreen = false, settings = false, children }: {
  title: string;
  onClose: () => void;
  fullScreen?: boolean;
  settings?: boolean;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  if (settings) {
    return (
      <dialog
        ref={dialog}
        aria-labelledby={heading}
        onClose={onClose}
        className="m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-[var(--daybit-panel)] text-[var(--daybit-text)] backdrop:bg-slate-950/55 md:daybit-panel md:m-auto md:h-[min(42rem,calc(100dvh-3rem))] md:w-[calc(100%_-_3rem)] md:max-w-5xl"
      >
        <div className="flex h-full min-h-0 flex-col">
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--daybit-border)] px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] md:px-6 md:py-3">
            <div className="flex min-w-0 items-center gap-3">
              <DaybitBrand compact />
              <h2 id={heading} className="border-l border-[var(--daybit-border)] pl-3 text-base font-semibold tracking-tight">{title}</h2>
            </div>
            <button type="button" autoFocus aria-label="Close settings" className="daybit-quiet size-11 shrink-0 px-0 motion-reduce:transition-none" onClick={() => dialog.current?.close()}>
              <X size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </header>
          {children}
        </div>
      </dialog>
    );
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={heading}
      onClose={onClose}
      className={fullScreen
        ? 'm-0 h-dvh max-h-none w-full max-w-none overflow-y-auto bg-[var(--daybit-page)] text-[var(--daybit-text)]'
        : 'daybit-panel m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-md overflow-y-auto text-[var(--daybit-text)] backdrop:bg-slate-950/55'}
    >
      <div className={fullScreen ? 'mx-auto max-w-2xl px-4 py-5 pb-safe sm:px-6 sm:pt-8' : 'p-5'}>
        <div className="mb-4 flex items-center justify-between gap-3">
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
