import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const owner = '10000000-0000-4000-8000-000000000001';
const other = '10000000-0000-4000-8000-000000000002';
const ownerSession = '20000000-0000-4000-8000-000000000001';
const otherSession = '20000000-0000-4000-8000-000000000002';
const readSql = (name) => readFile(new URL(`../supabase/${name}`, import.meta.url), 'utf8');
const habit = {
  id: 'water', name: 'Water', emoji: 'droplets', category: 'Health', color: 'blue',
  createdAt: '2026-11-01T00:00:00Z', completions: { '2026-11-29': true },
};

test('workspace deletion, stale write fencing, live sessions, and private feedback', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key);
      create table auth.sessions (id uuid primary key, user_id uuid references auth.users(id) on delete cascade, not_after timestamptz);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      create function auth.jwt() returns jsonb language sql stable as
        $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
      grant usage on schema auth to authenticated;
      create publication supabase_realtime;
      insert into auth.users values ('${owner}'), ('${other}');
      insert into auth.sessions (id, user_id) values ('${ownerSession}', '${owner}'), ('${otherSession}', '${other}');
    `);
    await db.exec(await readSql('schema.sql'));
    await db.exec('grant select, insert, update, delete on public.habits to authenticated');
    for (const name of [
      '20261204000100_habit_sync.sql',
      '20261204000200_require_habit_operations.sql',
      '20261204000300_explicit_guest_import.sql',
      '20261204000400_workspace_privacy.sql',
    ]) await db.exec(await readSql(`migrations/${name}`));

    const asUser = (uid, sid) => db.exec(`set role authenticated; set request.jwt.claim.sub = '${uid}'; set request.jwt.claims = '${JSON.stringify({ session_id: sid })}';`);
    const workspace = async (id) => (await db.query('select public.read_habit_workspace($1) as workspace', [id])).rows[0].workspace;
    const send = async (id, operation, operationId = randomUUID()) => (await db.query(
      'select public.apply_habit_operation($1, $2, $3) as outcome', [id, operationId, operation],
    )).rows[0].outcome;
    const feedback = (id, kind = 'bug', message = 'A synthetic test report.') =>
      db.query('select public.submit_daybit_feedback($1, $2, $3)', [id, kind, message]);
    const erase = (id, epoch, confirmation = 'DELETE HABIT DATA') => db.query(
      'select public.erase_daybit_data($1, $2, $3)', [id, epoch, confirmation],
    );
    const remove = (id, confirmation = 'DELETE ACCOUNT') => db.query(
      'select public.erase_daybit_account($1, $2)', [id, confirmation],
    );
    const create = { kind: 'create', habit };
    const importHabits = { kind: 'importGuest', habits: [habit] };

    await asUser(owner, ownerSession);
    await send(owner, create);
    const imported = (await db.query('select public.import_guest_habits($1, $2, $3) as outcome', [owner, randomUUID(), importHabits])).rows[0].outcome;
    assert.equal(imported, 'applied');
    const initial = await workspace(owner);
    assert.equal(initial.habits.length, 2);
    assert.ok(initial.habits.some((item) => item.completions['2026-11-29'] === true));
    assert.ok(initial.habits.every((item) => !('user_id' in item)));
    await assert.rejects(workspace(other), { code: '42501' });
    await assert.rejects(erase(other, 0), { code: '42501' });
    await assert.rejects(remove(other), { code: '42501' });
    await assert.rejects(erase(owner, 0, 'wrong'), { code: '22023' });
    await assert.rejects(remove(owner, 'wrong'), { code: '22023' });

    await asUser(owner, otherSession);
    assert.deepEqual((await db.query('select * from public.habits')).rows, []);
    await assert.rejects(send(owner, create), { code: '42501' });
    await assert.rejects(remove(owner), { code: '42501' });
    await assert.rejects(feedback(owner), { code: '42501' });

    await asUser(other, otherSession);
    await send(other, create);
    assert.equal((await db.query('select * from public.habits')).rows.length, 1);
    await asUser(owner, ownerSession);
    await assert.rejects(feedback(other), { code: '42501' });
    await assert.rejects(feedback(owner, 'bad-kind'), { code: '23514' });
    await assert.rejects(feedback(owner, 'bug', 'short'), { code: '23514' });
    await Promise.all(Array.from({ length: 5 }, () => feedback(owner)));
    await assert.rejects(feedback(owner), { code: 'P0001' });
    await assert.rejects(db.query('select * from public.daybit_feedback'), { code: '42501' });
    await assert.rejects(db.query('select daybit_private.apply_habit_operation($1, $2, $3)', [owner, randomUUID(), create]), { code: '42501' });

    const erased = await erase(owner, 0);
    assert.equal(erased.rows[0].erase_daybit_data, 1);
    assert.deepEqual(await workspace(owner), { epoch: 1, habits: [] });
    assert.equal(await send(owner, create), 'reset');
    assert.equal(await send(owner, { ...importHabits, epoch: 0 }), 'reset');
    await assert.rejects(erase(owner, 0), { code: '40001' });
    await assert.rejects(db.query('delete from public.habits'), { code: '42501' });
    assert.equal(await send(owner, { ...create, epoch: 1 }), 'applied');

    await remove(owner);
    await assert.rejects(send(owner, { ...create, epoch: 1 }), { code: 'P0002' });
    await assert.rejects(workspace(owner), { code: 'P0002' });
    await assert.rejects(feedback(owner), { code: 'P0002' });
    await asUser(other, otherSession);
    assert.equal((await workspace(other)).habits.length, 1);
    await db.exec('reset role');
    assert.equal((await db.query('select * from public.daybit_feedback')).rows.length, 0);
    assert.equal((await db.query('select * from public.habit_sync_receipts where user_id = $1', [owner])).rows.length, 0);
    assert.equal((await db.query('select * from auth.sessions where user_id = $1', [owner])).rows.length, 0);
    await db.exec('set role anon');
    await assert.rejects(workspace(other), { code: '42501' });
    await assert.rejects(remove(other), { code: '42501' });
    await assert.rejects(feedback(other), { code: '42501' });
  } finally {
    await db.close();
  }
});
