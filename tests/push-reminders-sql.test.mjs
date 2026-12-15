import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const owner = '10000000-0000-4000-8000-000000000001';
const other = '10000000-0000-4000-8000-000000000002';
const ownerSession = '20000000-0000-4000-8000-000000000001';
const otherSession = '20000000-0000-4000-8000-000000000002';
const source = (file) => readFile(new URL(`../supabase/${file}`, import.meta.url), 'utf8');
const endpoint = 'https://fcm.googleapis.com/fcm/send/test';
const subscription = { endpoint, keys: { p256dh: 'B' + 'a'.repeat(86), auth: 'a'.repeat(22) } };

test('push schedules respect local time and DST, isolate accounts and clear on deletion', async () => {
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
      insert into auth.users (id) values ('${owner}'), ('${other}');
      insert into auth.sessions (id, user_id) values ('${ownerSession}', '${owner}'), ('${otherSession}', '${other}');
    `);
    await db.exec(await source('schema.sql'));
    for (const file of (await readdir(new URL('../supabase/migrations/', import.meta.url))).sort()) {
      if (file.endsWith('.sql')) await db.exec(await source('migrations/' + file));
    }

    const value = async (sql, args = []) => (await db.query(sql, args)).rows[0]?.value;
    const next = async (at, time, zone, day = null) => (await value(
      'select daybit_private.next_push_reminder($1, $2, $3, $4) as value', [at, time, zone, day])).toISOString();
    assert.equal(await next('2026-12-07T00:00:00Z', '19:00', 'Asia/Kolkata'), '2026-12-07T13:30:00.000Z');
    assert.equal(await next('2026-12-07T15:00:00Z', '19:00', 'Asia/Kolkata'), '2026-12-08T13:30:00.000Z');
    assert.equal(await next('2026-03-08T06:00:00Z', '02:30', 'America/New_York'), '2026-03-08T07:30:00.000Z');
    assert.equal(await next('2026-11-01T04:00:00Z', '01:30', 'America/New_York'), '2026-11-01T06:30:00.000Z');
    assert.equal(await next('2026-11-01T04:00:00Z', '01:30', 'America/New_York', '2026-11-01'), '2026-11-02T06:30:00.000Z');

    const asUser = async (id, session) => db.exec(`reset role; set role authenticated;
      set request.jwt.claim.sub = '${id}'; set request.jwt.claims = '${JSON.stringify({ session_id: session })}';`);
    const save = (id, data = subscription, time = '19:00', zone = 'Asia/Kolkata') =>
      db.query('select public.save_push_reminder($1, $2, $3, $4)', [id, data, time, zone]);
    const status = (id) => value('select public.read_push_reminder($1, $2) as value', [id, endpoint]);
    const remove = (id) => value('select public.remove_push_reminder($1, $2) as value', [id, endpoint]);
    const claim = async () => (await db.query('select * from public.claim_push_reminders()')).rows;
    const forceDue = async () => {
      await db.exec("reset role; update daybit_private.push_reminders set next_at = now() - interval '1 minute'; set role service_role;");
    };

    await db.exec('set role anon');
    await assert.rejects(save(owner), { code: '42501' });
    await asUser(owner, otherSession);
    await assert.rejects(save(owner), { code: '42501' });
    await asUser(owner, ownerSession);
    await assert.rejects(save(owner, subscription, '24:00'), { code: '22023' });
    await assert.rejects(save(owner, subscription, '12:00', 'Invented/Zone'), { code: '22023' });
    await assert.rejects(save(owner, { ...subscription, endpoint: 'https://fcm.googleapis.com.example.test/fcm' }), { code: '22023' });
    await save(owner);
    assert.deepEqual(await status(owner), { time: '19:00', zone: 'Asia/Kolkata' });
    await assert.rejects(claim(), { code: '42501' });
    await assert.rejects(db.query('select * from daybit_private.push_reminders'), { code: '42501' });

    await asUser(other, otherSession);
    assert.equal(await status(other), null);
    assert.equal(await remove(other), false);
    await assert.rejects(save(other), { code: '42501' });
    await assert.rejects(status(owner), { code: '42501' });

    await forceDue();
    const [first] = await claim();
    assert.deepEqual(first.subscription, subscription);
    assert.deepEqual(await claim(), []);
    const current = (revision) => value('select public.push_reminder_is_current($1, $2) as value', [endpoint, revision]);
    assert.equal(await current(first.revision), true);
    await asUser(owner, ownerSession);
    await save(owner, subscription, '20:00');
    await db.exec('reset role; set role service_role;');
    assert.equal(await current(first.revision), false);
    await db.query('select public.prune_push_reminder($1, $2)', [endpoint, first.revision]);

    await asUser(owner, ownerSession);
    assert.deepEqual(await status(owner), { time: '20:00', zone: 'Asia/Kolkata' });
    assert.equal(await remove(owner), true);
    assert.equal(await status(owner), null);
    await save(owner);
    await db.exec("reset role; update daybit_private.push_reminders set next_at = now() - interval '1 hour'; set role service_role;");
    assert.deepEqual(await claim(), [], 'missed notifications expire instead of arriving hours late');
    await db.exec("reset role; update auth.sessions set not_after = now() - interval '1 minute';");
    await forceDue();
    assert.deepEqual(await claim(), [], 'an expired sign-in session cannot send reminders');
    await db.exec('reset role; update auth.sessions set not_after = null;');
    await asUser(owner, ownerSession);
    await db.query('select public.erase_daybit_account($1, $2)', [owner, 'DELETE ACCOUNT']);
    await db.exec('reset role');
    assert.equal(await value('select count(*)::int as value from daybit_private.push_reminders'), 0);
  } finally {
    await db.close();
  }
});
