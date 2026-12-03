import { emptySyncState } from './habitSync.ts';
import type { SyncState, SyncStore } from './habitSync.ts';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('daybit-habit-sync', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('accounts');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function accountSyncStore(accountId: string): SyncStore & { close: () => void } {
  const database = openDatabase();
  async function transact(change?: (state: SyncState) => SyncState): Promise<SyncState> {
    const db = await database;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('accounts', change ? 'readwrite' : 'readonly');
      const records = transaction.objectStore('accounts');
      const request = records.get(accountId);
      let state: SyncState;
      transaction.oncomplete = () => resolve(state);
      transaction.onabort = () => reject(transaction.error ?? new Error('Habit storage transaction failed'));
      request.onsuccess = () => {
        state = request.result ?? emptySyncState();
        if (change) {
          try {
            state = change(state);
            records.put(state, accountId);
          } catch (error) {
            reject(error);
            transaction.abort();
          }
        }
      };
    });
  }
  return { read: () => transact(), update: transact, close: () => void database.then((db) => db.close(), () => {}) };
}
