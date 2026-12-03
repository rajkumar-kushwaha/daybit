import { useSyncExternalStore } from 'react';
import { waitForHabitWrites } from './lib/habitSyncStore';

let registration: ServiceWorkerRegistration | undefined;
let updateReady = false;
const listeners = new Set<() => void>();

function notifyUpdate() {
  updateReady = true;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function usePWAUpdateReady() {
  return useSyncExternalStore(subscribe, () => updateReady);
}

export async function applyPWAUpdate() {
  await waitForHabitWrites();
  const waiting = registration?.waiting;
  if (!waiting) {
    window.location.reload();
    return;
  }
  navigator.serviceWorker.addEventListener('controllerchange', async () => {
    await waitForHabitWrites();
    window.location.reload();
  }, { once: true });
  waiting.postMessage({ type: 'SKIP_WAITING' });
}

export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

  void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then((registered) => {
    registration = registered;
    if (registered.waiting) notifyUpdate();
    const watch = (worker: ServiceWorker | null) => {
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) notifyUpdate();
      });
    };
    watch(registered.installing);
    registered.addEventListener('updatefound', () => watch(registered.installing));
    // Long-lived installed sessions can discover releases without reloading.
    window.addEventListener('focus', () => { void registered.update().catch(() => {}); });
  }).catch((error) => console.warn('[Daybit PWA] Service worker registration failed:', error));
}
