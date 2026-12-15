import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const ids = Array.from({ length: 8 }, (_, i) => `10000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`);
const sessions = ids.map((id) => id.replace(/^1/, '2'));
const day = "(now() at time zone 'UTC')::date";
const source = (name) => readFile(new URL(`../supabase/${name}`, import.meta.url), 'utf8');

test('founder dashboard enforces live admin access and returns only aggregate metrics and feedback text', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema auth;
      create table auth.users (id uuid primary key, created_at timestamptz default now());
      create table auth.sessions (id uuid primary key, user_id uuid references auth.users(id) on delete cascade, not_after timestamptz);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      create function auth.jwt() returns jsonb language sql stable as
        $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
      grant usage on schema auth to authenticated;
      create publication supabase_realtime;
    `);
    await db.exec(await source('schema.sql'));
    const legacy = 'f0000000-0000-4000-8000-000000000001';
    const legacySession = 'f1000000-0000-4000-8000-000000000001';
    const operationId = 'f2000000-0000-4000-8000-000000000001';
    const epochZeroCheckin = { kind: 'checkin', habitId: 'legacy-water', date: '2024-02-29', completed: true, epoch: 0 };
    const applyLegacyOperation = async (operation) => (await db.query(
      'select public.apply_habit_operation($1, $2, $3) as result', [legacy, operationId, operation],
    )).rows[0].result;
    await db.query('insert into auth.users (id) values ($1)', [legacy]);
    await db.query('insert into auth.sessions (id, user_id) values ($1, $2)', [legacySession, legacy]);
    await db.exec('grant select, insert, update, delete on public.habits to authenticated');
    await db.query(`insert into public.habits (user_id, id, name, category, emoji, color, completions)
      values ($1, 'legacy-water', 'Preserved history', 'Health', 'droplets', 'blue', '{"2024-02-28":false,"2024-02-29":true}')`, [legacy]);

    const migrations = await readdir(new URL('../supabase/migrations/', import.meta.url));
    for (const name of migrations.filter((name) => name.endsWith('.sql')).sort()) {
      await db.exec(await source(`migrations/${name}`));
      if (name.startsWith('20261204000100') || name.startsWith('20261204000200')) {
        await db.exec(`set role authenticated; set request.jwt.claim.sub = '${legacy}';`);
        const legacyWrite = () => db.query("update public.habits set name = name where id = 'legacy-water'");
        if (name.startsWith('20261204000100')) {
          await legacyWrite();
          assert.equal(await applyLegacyOperation(epochZeroCheckin), 'applied');
        } else await assert.rejects(legacyWrite(), { code: '42501' });
        await db.exec('reset role');
      }
    }
    await db.exec(`set role authenticated; set request.jwt.claim.sub = '${legacy}'; set request.jwt.claims = '${JSON.stringify({ session_id: legacySession })}';`);
    assert.equal(await applyLegacyOperation(epochZeroCheckin), 'applied');
    await assert.rejects(applyLegacyOperation({ ...epochZeroCheckin, completed: false }), { code: '22023' });
    const migrated = (await db.query('select public.read_habit_workspace($1) as result', [legacy])).rows[0].result;
    assert.equal(migrated.epoch, 0);
    assert.equal(migrated.habits[0].id, 'legacy-water');
    assert.deepEqual(migrated.habits[0].completions, { '2024-02-28': false, '2024-02-29': true });
    await db.exec('reset role');
    await db.query('delete from auth.users where id = $1', [legacy]);

    for (const [i, id] of ids.entries()) {
      await db.query(`insert into auth.users values ($1, ((${day} - $2::integer)::timestamp at time zone 'UTC'))`, [id, i < 5 ? 35 : 4]);
      await db.query('insert into auth.sessions (id, user_id) values ($1, $2)', [sessions[i], id]);
    }
    await db.exec(`update daybit_private.analytics_window set started_at = now() - interval '45 days'`);
    const provision = () => db.query('insert into daybit_private.founder_admins values ($1)', [ids[0]]);
    const asUser = (i, session = sessions[i]) => db.exec(`set role authenticated; set request.jwt.claim.sub = '${ids[i]}'; set request.jwt.claims = '${JSON.stringify({ session_id: session, user_metadata: { admin: true } })}';`);
    const metrics = async () => (await db.query('select public.read_founder_metrics() as result')).rows[0].result;
    const report = async (offset, kind) => (await db.query('select public.read_founder_feedback($1, $2) as result', [offset, kind])).rows[0].result;
    const record = (id, feature) => db.query('select public.record_daybit_activity($1, $2)', [id, feature]);

    await db.exec('set role anon');
    await assert.rejects(metrics(), { code: '42501' });
    await assert.rejects(report(0, 'all'), { code: '42501' });
    await assert.rejects(record(ids[0], 'tracker'), { code: '42501' });
    await asUser(0);
    await assert.rejects(metrics(), { code: '42501' });
    await assert.rejects(provision(), { code: '42501' });
    await assert.rejects(report(0, 'all'), { code: '42501' });
    await assert.rejects(record(ids[1], 'tracker'), { code: '42501' });
    await assert.rejects(record(ids[0], 'custom_payload'), { code: '22023' });

    await db.exec('reset role');
    await provision();
    await asUser(0, sessions[1]);
    await assert.rejects(metrics(), { code: '42501' });
    await assert.rejects(report(0, 'all'), { code: '42501' });
    await asUser(0);
    await record(ids[0], 'tracker');
    await record(ids[0], 'weekly_review');
    await record(ids[0], 'weekly_review');
    await record(ids[0], 'focus_mode');
    let result = await metrics();
    assert.deepEqual(result.active, { daily: 1, weekly: 1, monthly: 1 });
    assert.equal(result.features.weekly_review, null);
    assert.equal(result.features.yearly_heatmap, 0);
    assert.equal(result.registrations.length, 30);
    assert.equal(result.registrations.reduce((sum, item) => sum + item.count, 0), 3);

    await db.exec('reset role');
    for (let i = 0; i < 5; i++) {
      await db.query(`insert into public.habits (id, user_id, name, category, emoji, color, completions)
        values ('personal-id', $1, 'Private habit name', 'Health', 'activity', 'blue', '{"2024-01-01":true,"2024-01-02":false}')`, [ids[i]]);
      await db.query(`insert into daybit_private.daily_activity (activity_date, user_id, features) values
        (${day} - 28, $1, 1)`, [ids[i]]);
      if (i < 3) await db.query(`insert into daybit_private.daily_activity values (${day} - 5, $1, 0)`, [ids[i]]);
    }
    await db.query(`insert into daybit_private.daily_activity values (${day} - 90, $1, 0)`, [ids[0]]);
    await db.exec('update daybit_private.analytics_window set pruned_through = null');
    for (let i = 0; i < 21; i++) {
      await db.query("insert into public.daybit_feedback (user_id, kind, message) values ($1, 'bug', 'Synthetic bug report')", [ids[1]]);
    }
    await db.query("insert into public.daybit_feedback (user_id, kind, message) values ($1, 'feature', 'Synthetic feature request')", [ids[2]]);

    await asUser(0);
    await record(ids[0], 'tracker');
    result = await metrics();
    assert.equal(result.registered, 8);
    assert.deepEqual(result.active, { daily: 1, weekly: 3, monthly: 5 });
    assert.deepEqual(result.retention, [{ days: 7, eligible: 5, returned: 5 }, { days: 30, eligible: 5, returned: 3 }]);
    assert.deepEqual(result.habits, { accounts: 5, total: 5, checkIns: 5 });
    assert.equal(result.features.weekly_review, 5);
    assert.doesNotMatch(JSON.stringify(result), /Private habit name|personal-id|2024-01-01|user_id/);
    const first = await report(0, 'bug');
    const next = await report(20, 'bug');
    assert.equal(first.items.length, 20);
    assert.equal(first.hasMore, true);
    assert.equal(next.items.length, 1);
    assert.equal(next.hasMore, false);
    assert.equal((await report(0, 'feature')).items.length, 1);
    assert.doesNotMatch(JSON.stringify(first), /user_id|10000000-0000-4000-8000/);
    await assert.rejects(report(-1, 'all'), { code: '22023' });
    await assert.rejects(db.query('select * from daybit_private.daily_activity'), { code: '42501' });
    await asUser(1);
    await assert.rejects(metrics(), { code: '42501' });
    await assert.rejects(report(0, 'all'), { code: '42501' });

    await db.exec('reset role');
    assert.equal((await db.query(`select * from daybit_private.daily_activity where activity_date < ${day} - 89`)).rows.length, 0);
    await asUser(0);
    await db.query("select public.erase_daybit_account($1, 'DELETE ACCOUNT')", [ids[0]]);
    await assert.rejects(metrics(), { code: '42501' });
    await db.exec('reset role');
    assert.equal((await db.query('select * from daybit_private.founder_admins')).rows.length, 0);
    assert.equal((await db.query('select * from daybit_private.daily_activity where user_id = $1', [ids[0]])).rows.length, 0);
  } finally {
    await db.close();
  }
});
