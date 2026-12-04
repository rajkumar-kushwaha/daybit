import { useCallback, useEffect, useRef } from 'react';

export type ActivityFeature = 'tracker' | 'weekly_review' | 'yearly_heatmap' | 'focus_mode' | 'data_export';

export function useDaybitActivity(accountId: string | undefined, trackerVisible: boolean) {
  const sent = useRef(new Map<string, string>());

  const record = useCallback((feature: ActivityFeature) => {
    if (!accountId || !navigator.onLine || document.visibilityState !== 'visible') return;
    const day = new Date().toISOString().slice(0, 10);
    const key = `${accountId}:${feature}`;
    if (sent.current.get(key) === day) return;
    sent.current.set(key, day);
    void import('../lib/supabase').then(async ({ supabase }) => {
      const { error } = await supabase.rpc('record_daybit_activity', { account_id: accountId, feature });
      if (error) throw error;
    }).catch(() => {
      if (sent.current.get(key) === day) sent.current.delete(key);
    });
  }, [accountId]);

  useEffect(() => {
    if (!accountId || !trackerVisible) return;
    let timer: ReturnType<typeof setTimeout>;
    function markVisible() {
      clearTimeout(timer);
      record('tracker');
      const now = new Date();
      const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
      timer = setTimeout(markVisible, midnight - now.getTime() + 100);
    }
    markVisible();
    window.addEventListener('online', markVisible);
    window.addEventListener('focus', markVisible);
    document.addEventListener('visibilitychange', markVisible);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('online', markVisible);
      window.removeEventListener('focus', markVisible);
      document.removeEventListener('visibilitychange', markVisible);
    };
  }, [accountId, trackerVisible, record]);

  return record;
}
