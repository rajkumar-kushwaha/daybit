import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stagingEnv, stagingProject, stagingUrl } from '../scripts/staging-env.mjs';

const publishable = 'sb_publishable_' + 'x'.repeat(24);
const config = (url, key) => `VITE_SUPABASE_URL=${url}\nVITE_SUPABASE_ANON_KEY=${key}\n`;
const token = (payload) => `synthetic.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.signature`;

test('local staging requires the exact HTTPS staging project and strips unrelated configuration', () => {
  assert.deepEqual(stagingEnv(config(stagingUrl + '/', publishable) + 'VITE_OTHER=discarded\n'), {
    VITE_SUPABASE_URL: stagingUrl, VITE_SUPABASE_ANON_KEY: publishable,
  });
  for (const url of ['', 'https://other.supabase.co', stagingUrl + '.example.test', stagingUrl + '/rest/v1', stagingUrl + '?a=1']) {
    assert.throws(() => stagingEnv(config(url, publishable)), /exact daybit-staging Project URL/);
  }
});

test('local staging rejects missing and privileged keys and checks legacy anon project references', () => {
  const anon = token({ role: 'anon', ref: stagingProject });
  assert.equal(stagingEnv(config(stagingUrl, anon)).VITE_SUPABASE_ANON_KEY, anon);
  for (const wrong of ['', 'sb_secret_' + 'x'.repeat(24), token({ role: 'service_role', ref: stagingProject }),
    token({ role: 'anon', ref: 'other' })]) {
    assert.throws(() => stagingEnv(config(stagingUrl, wrong)), /staging publishable key or a staging anon key/);
  }
});

test('local staging passes through only the public push key', () => {
  const publicKey = 'B' + 'x'.repeat(86);
  assert.deepEqual(stagingEnv(config(stagingUrl, publishable) +
    `VITE_PUSH_PUBLIC_KEY=${publicKey}\nDAYBIT_PUSH_VAPID_PRIVATE_KEY=ignored\n`), {
    VITE_SUPABASE_URL: stagingUrl, VITE_SUPABASE_ANON_KEY: publishable, VITE_PUSH_PUBLIC_KEY: publicKey,
  });
  assert.throws(() => stagingEnv(config(stagingUrl, publishable) +
    `VITE_PUSH_PUBLIC_KEY=${'x'.repeat(43)}\n`), /only the staging public VAPID key/);
});
