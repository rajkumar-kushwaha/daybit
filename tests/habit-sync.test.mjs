import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { applyOperation, emptySyncState, queueGuestImport, syncHabits, visibleHabits } from '../src/lib/habitSync.ts';
import { accountSyncStore } from '../src/lib/habitSyncStore.ts';

const monday = '2026-11-30';
const tuesday = '2026-12-01';
const habit = {
  id: 'water', name: 'Water', emoji: 'droplets', category: 'Health', color: 'blue',
  createdAt: '2026-11-01T00:00:00Z', completions: {},
};
const active = () => true;
const publish = () => {};
const check = (date, completed = true) => ({ kind: 'checkin', habitId: habit.id, date, completed });
const enqueue = (store, operation) => store.update((state) => ({
  ...state, pending: [...state.pending, { id: randomUUID(), operation }],
}));
const seed = (store, snapshot = [habit]) => store.update(() => ({ ...emptySyncState(), snapshot }));
const visible = async (store) => visibleHabits(await store.read());
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
};

function syntheticCloud(initial = [habit]) {
  let habits = initial;
  const receipts = new Map();
  return {
    async send({ id, operation }) {
      if (receipts.has(id)) return receipts.get(id);
      const missing = ['checkin', 'edit'].includes(operation.kind)
        && !habits.some((item) => item.id === operation.habitId);
      const outcome = missing ? 'missing' : 'applied';
      habits = applyOperation(habits, operation);
      receipts.set(id, outcome);
      return outcome;
    },
    async fetch() { return { epoch: 0, habits: structuredClone(habits) }; },
  };
}

test('offline changes survive reopening IndexedDB and replay in order', async () => {
  const account = randomUUID();
  const original = accountSyncStore(account);
  const cloud = syntheticCloud();
  await seed(original);
  await enqueue(original, check(monday));
  await enqueue(original, check(monday, false));
  await enqueue(original, check(tuesday));
  await assert.rejects(syncHabits(original, {
    ...cloud, send: async () => { throw new Error('offline'); },
  }, active, publish), /offline/);
  original.close();

  const reopened = accountSyncStore(account);
  assert.equal((await reopened.read()).pending.length, 3);
  assert.deepEqual((await visible(reopened))[0].completions, { [tuesday]: true });
  await syncHabits(reopened, cloud, active, publish);
  assert.deepEqual((await cloud.fetch()).habits[0].completions, { [tuesday]: true });
  assert.equal((await reopened.read()).pending.length, 0);
  reopened.close();
});

test('independent devices keep concurrent changes to different dates', async () => {
  const phone = accountSyncStore(randomUUID());
  const laptop = accountSyncStore(randomUUID());
  const cloud = syntheticCloud();
  await Promise.all([seed(phone), seed(laptop)]);
  await Promise.all([enqueue(phone, check(monday)), enqueue(laptop, check(tuesday))]);
  await Promise.all([
    syncHabits(phone, cloud, active, publish), syncHabits(laptop, cloud, active, publish),
  ]);
  const expected = { [monday]: true, [tuesday]: true };
  assert.deepEqual((await cloud.fetch()).habits[0].completions, expected);
  await syncHabits(phone, cloud, active, publish);
  assert.deepEqual((await visible(phone))[0].completions, expected);
  phone.close();
  laptop.close();
});

test('a lost response and retry do not undo a newer edit to the same day', async () => {
  const phone = accountSyncStore(randomUUID());
  const laptop = accountSyncStore(randomUUID());
  const cloud = syntheticCloud();
  await Promise.all([seed(phone), seed(laptop)]);
  await enqueue(phone, check(monday));
  await assert.rejects(syncHabits(phone, {
    ...cloud,
    send: async (entry) => {
      await cloud.send(entry);
      throw new Error('lost response');
    },
  }, active, publish), /lost response/);
  await enqueue(laptop, check(monday, false));
  await syncHabits(laptop, cloud, active, publish);
  await syncHabits(phone, cloud, active, publish);
  assert.deepEqual((await visible(phone))[0].completions, {});
  assert.equal((await phone.read()).pending.length, 0);
  phone.close();
  laptop.close();
});

test('a delayed refresh cannot overwrite a newer confirmation from another tab', async () => {
  const account = randomUUID();
  const tabA = accountSyncStore(account);
  const tabB = accountSyncStore(account);
  const cloud = syntheticCloud();
  const started = deferred();
  const release = deferred();
  await seed(tabA);
  const refresh = syncHabits(tabA, {
    ...cloud,
    async fetch() {
      const old = await cloud.fetch();
      started.resolve();
      await release.promise;
      return old;
    },
  }, active, publish);
  await started.promise;
  await enqueue(tabB, check(monday));
  await syncHabits(tabB, cloud, active, publish);
  release.resolve();
  await refresh;
  assert.deepEqual((await visible(tabA))[0].completions, { [monday]: true });
  tabA.close();
  tabB.close();
});

test('queued creates precede check-ins, and edits preserve completion history', async () => {
  const store = accountSyncStore(randomUUID());
  const cloud = syntheticCloud([]);
  const { completions, ...details } = habit;
  await seed(store, []);
  await enqueue(store, { kind: 'create', habit: details });
  await enqueue(store, check(tuesday));
  await enqueue(store, { kind: 'edit', habitId: habit.id, habit: { ...details, name: 'Drink water' } });
  await syncHabits(store, cloud, active, publish);
  assert.deepEqual(await visible(store), [{ ...habit, name: 'Drink water', completions: { [tuesday]: true } }]);
  store.close();
});

test('accounts have independent queues and a deleted habit stays deleted', async () => {
  const first = accountSyncStore(randomUUID());
  const second = accountSyncStore(randomUUID());
  const cloud = syntheticCloud([]);
  await seed(first);
  await enqueue(first, check(monday));
  assert.deepEqual(await second.read(), emptySyncState());
  await syncHabits(first, cloud, active, publish);
  assert.deepEqual(await visible(first), []);
  assert.equal((await first.read()).missingHabit, true);
  assert.equal((await first.read()).pending.length, 0);
  first.close();
  second.close();
});

test('guest copy is explicit, keeps an empty workspace empty, and survives account switches', async () => {
  const account = randomUUID();
  const a = accountSyncStore(account);
  const b = accountSyncStore(randomUUID());
  const id = randomUUID();
  const empty = await a.read();
  assert.equal(queueGuestImport(empty, [], id), empty);
  const guest = [{ ...habit, completions: { [monday]: true } }];
  await a.update((state) => queueGuestImport(state, guest, id));
  await a.update((state) => queueGuestImport(state, guest, randomUUID()));
  a.close();

  assert.deepEqual(await b.read(), emptySyncState());
  const restored = accountSyncStore(account);
  assert.deepEqual((await restored.read()).pending, [{ id, operation: { kind: 'importGuest', habits: guest } }]);
  assert.deepEqual(await visible(restored), []);
  assert.deepEqual(guest[0].completions, { [monday]: true });
  restored.close();
  b.close();
});

test('a stale offline queue is discarded when the cloud workspace was reset', async () => {
  const store = accountSyncStore(randomUUID());
  await seed(store);
  await enqueue(store, check(monday));
  let sent = 0;
  await syncHabits(store, {
    async send(_entry, epoch) {
      assert.equal(epoch, 0);
      sent++;
      return 'reset';
    },
    async fetch() { return { epoch: 1, habits: [] }; },
  }, active, publish);
  assert.equal(sent, 1);
  assert.equal((await store.read()).epoch, 1);
  assert.deepEqual(await visible(store), []);
  assert.deepEqual((await store.read()).pending, []);
  store.close();
});
