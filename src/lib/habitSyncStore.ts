import { emptySyncState } from './habitSync.ts';
import type { SyncState, SyncStore } from './habitSync.ts';

const pendingWrites = new Set<Promise<SyncState>>();

export async function waitForHabitWrites(): Promise<void> {
  while (pendingWrites.size) await Promise.allSettled(pendingWrites);
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('daybit-habit-sync', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('accounts');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function accountSyncStore(accountId: string): SyncStore & { close: () => void; erase: () => Promise<void> } {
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
  function update(change: (state: SyncState) => SyncState) {
    const write = transact(change);
    pendingWrites.add(write);
    const finish = () => pendingWrites.delete(write);
    void write.then(finish, finish);
    return write;
  }

  async function erase() {
    const db = await database;
    return new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('accounts', 'readwrite');
      transaction.objectStore('accounts').delete(accountId);
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error ?? new Error('Account cache could not be cleared'));
    });
  }

  return { read: () => transact(), update, erase, close: () => void database.then((db) => db.close(), () => {}) };
}
