import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const readSql = (name) => readFile(new URL(`../supabase/${name}`, import.meta.url), 'utf8');
const owner = '10000000-0000-4000-8000-000000000001';
const returningEmpty = '10000000-0000-4000-8000-000000000002';
const newcomer = '10000000-0000-4000-8000-000000000003';
const habit = {
  id: 'water', name: 'Water', emoji: 'droplets', category: 'Health', color: 'blue',
  createdAt: '2026-11-01T00:00:00Z', completions: { '2026-11-29': true },
};
const check = (date, completed = true) => ({ kind: 'checkin', habitId: habit.id, date, completed });

test('migrations and habit RPC preserve history and enforce account boundaries in PostgreSQL', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to authenticated;
      create publication supabase_realtime;
      insert into auth.users values ('${owner}'), ('${returningEmpty}');
    `);
    await db.exec(await readSql('schema.sql'));
    await db.query(`
      insert into public.habits (user_id, id, name, emoji, category, color, completions)
      values ($1, 'water', 'Water', 'droplets', 'Health', 'blue', $2)
    `, [owner, habit.completions]);
    await db.exec('grant select, insert, update, delete on public.habits to authenticated');
    await db.exec('grant update (completions) on public.habits to authenticated');
    const before = (await db.query('select * from public.habits')).rows;
    await db.exec(await readSql('migrations/20261204000100_habit_sync.sql'));
    assert.deepEqual((await db.query('select * from public.habits')).rows, before);

    await db.query('insert into auth.users values ($1)', [newcomer]);
    const asUser = (id) => db.exec(`set role authenticated; set request.jwt.claim.sub = '${id}';`);
    const mutate = async (id, operation, operationId = randomUUID()) => {
      const result = await db.query('select public.apply_habit_operation($1, $2, $3) as outcome', [id, operationId, operation]);
      return result.rows[0].outcome;
    };
    const initialize = { kind: 'initialize', habits: [habit] };

    await asUser(returningEmpty);
    await mutate(returningEmpty, initialize);
    assert.deepEqual((await db.query('select * from public.habits')).rows, []);
    await assert.rejects(mutate(owner, check('2026-12-01')), { code: '42501' });
    await assert.rejects(db.query('select * from public.habit_sync_receipts'), { code: '42501' });

    await asUser(newcomer);
    await mutate(newcomer, initialize);
    await mutate(newcomer, { kind: 'delete', habitId: habit.id });
    await mutate(newcomer, initialize);
    assert.deepEqual((await db.query('select * from public.habits')).rows, []);

    await asUser(owner);
    const monday = '2026-11-30';
    const tuesday = '2026-12-01';
    const firstId = randomUUID();
    await Promise.all([mutate(owner, check(monday), firstId), mutate(owner, check(tuesday))]);
    let rows = (await db.query('select * from public.habits')).rows;
    assert.deepEqual(rows[0].completions, { ...habit.completions, [monday]: true, [tuesday]: true });
    await mutate(owner, check(monday, false));
    await mutate(owner, check(monday), firstId);
    await assert.rejects(mutate(owner, check(monday, false), firstId), { code: '22023' });
    await assert.rejects(mutate(owner, check('2026-02-30')));
    await mutate(owner, { kind: 'edit', habitId: habit.id, habit: { ...habit, name: 'Drink water', completions: {} } });
    rows = (await db.query('select * from public.habits')).rows;
    assert.equal(rows[0].name, 'Drink water');
    assert.deepEqual(rows[0].completions, { ...habit.completions, [tuesday]: true });

    await db.exec('reset role');
    await db.exec(await readSql('migrations/20261204000200_require_habit_operations.sql'));
    await db.exec(await readSql('migrations/20261204000300_explicit_guest_import.sql'));
    await asUser(owner);
    const importGuest = async (account, operationId, habits) => db.query(
      'select public.import_guest_habits($1, $2, $3)', [account, operationId, { kind: 'importGuest', habits }],
    );
    const guest = { ...habit, completions: { '2026-12-02': true } };
    const guestImportId = randomUUID();
    await assert.rejects(importGuest(returningEmpty, guestImportId, [guest]), { code: '42501' });
    const existingHabits = (await db.query('select * from public.habits')).rows;
    await importGuest(owner, guestImportId, [guest]);
    await importGuest(owner, guestImportId, [guest]);
    await importGuest(owner, randomUUID(), [guest]);
    const imported = (await db.query("select * from public.habits where id <> 'water'")).rows;
    assert.equal(imported.length, 1);
    assert.deepEqual(imported[0].completions, guest.completions);
    assert.deepEqual((await db.query("select * from public.habits where id = 'water'")).rows, existingHabits);
    await mutate(owner, { kind: 'delete', habitId: imported[0].id });
    await importGuest(owner, guestImportId, [guest]);
    await asUser(owner);
    await assert.rejects(db.query("update public.habits set completions = '{}'"), { code: '42501' });
    await assert.rejects(db.query('delete from public.habits'), { code: '42501' });
    assert.equal((await db.query('select * from public.habits')).rows.length, 1);
    await mutate(owner, { kind: 'delete', habitId: habit.id });
    assert.equal(await mutate(owner, check(tuesday)), 'missing');
    assert.deepEqual((await db.query('select * from public.habits')).rows, []);
    await db.exec('set role anon');
    await assert.rejects(mutate(owner, check(tuesday)), { code: '42501' });
  } finally {
    await db.close();
  }
});
