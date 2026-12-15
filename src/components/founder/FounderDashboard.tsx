import { useEffect, useState } from 'react';
import { DaybitBrand } from '../DaybitBrand';
import { useTheme } from '../../hooks/useTheme';
import { signInWithGoogle, supabase } from '../../lib/supabase';
import { FounderMetricsView } from './FounderMetricsView';
import { FounderFeedback } from './FounderFeedback';
import type { FounderMetrics } from './types';

type View =
  | { id: string; status: 'loading' | 'denied' | 'unavailable' }
  | { id: string; status: 'ready'; metrics: FounderMetrics };

export function FounderDashboard() {
  useTheme();
  const [account, setAccount] = useState<string | null>();
  const [view, setView] = useState<View>();
  const [refresh, setRefresh] = useState(0);
  const [authError, setAuthError] = useState(false);

  useEffect(() => {
    document.title = 'Founder dashboard · DAYBIT';
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex, nofollow';
    document.head.append(robots);
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setAccount(session?.user.id ?? null);
      if (event === 'SIGNED_IN' && (location.hash || new URLSearchParams(location.search).has('code'))) {
        history.replaceState({}, '', '/founder');
      }
    });
    return () => {
      robots.remove();
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!account) {
      setView(undefined);
      return;
    }
    const id = account;
    let active: AbortController | undefined;
    function load() {
      active?.abort();
      if (document.visibilityState !== 'visible' || !navigator.onLine) {
        setView({ id, status: 'unavailable' });
        return;
      }
      const request = new AbortController();
      active = request;
      void supabase.rpc('read_founder_metrics').abortSignal(request.signal).then(({ data, error }) => {
        if (request.signal.aborted) return;
        if (error) setView({ id, status: error.code === '42501' ? 'denied' : 'unavailable' });
        else setView({ id, status: 'ready', metrics: data as FounderMetrics });
      });
    }
    setView({ id, status: 'loading' });
    load();
    const timer = setInterval(load, 60_000);
    document.addEventListener('visibilitychange', load);
    window.addEventListener('online', load);
    window.addEventListener('offline', load);
    return () => {
      active?.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
      window.removeEventListener('online', load);
      window.removeEventListener('offline', load);
    };
  }, [account, refresh]);

  const current = view?.id === account ? view : undefined;
  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6 sm:py-10">
      <nav aria-label="Daybit" className="flex items-center justify-between gap-2">
        <a href="/" aria-label="Daybit home"><DaybitBrand /></a>
        <a href="/" className="daybit-secondary">Back to tracker</a>
      </nav>
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Founder dashboard</h1>
        {current?.status === 'ready' && <button type="button" className="daybit-secondary" onClick={() => setRefresh((value) => value + 1)}>Refresh</button>}
      </div>
      {account === undefined && <p role="status" className="daybit-panel p-4">Checking account…</p>}
      {account === null && (
        <section className="daybit-panel space-y-3 p-4">
          <p className="text-sm">Sign in with an authorized founder account.</p>
          <button type="button" className="daybit-primary" onClick={() => {
            setAuthError(false);
            void signInWithGoogle().catch(() => setAuthError(true));
          }}>Sign in with Google</button>
          {authError && <p role="alert" className="text-sm">Sign-in could not start. Try again.</p>}
        </section>
      )}
      {account && (!current || current.status === 'loading') && <p role="status" className="daybit-panel p-4">Loading dashboard…</p>}
      {current?.status === 'denied' && <p role="status" className="daybit-panel p-4">This account does not have founder access.</p>}
      {current?.status === 'unavailable' && (
        <div className="daybit-panel space-y-3 p-4">
          <p role="status">The dashboard is unavailable. Check your connection and try again.</p>
          <button type="button" onClick={() => setRefresh((value) => value + 1)} className="daybit-secondary">Retry</button>
        </div>
      )}
      {current?.status === 'ready' && (
        <>
          <FounderMetricsView metrics={current.metrics} />
          <FounderFeedback key={current.id} />
        </>
      )}
    </main>
  );
}
