import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createECDH, randomBytes } from 'node:crypto';
import webpush from 'web-push';
import { legacyReminderTime, isReminderTime } from '../src/utils/dailyReminder.ts';
import { deliverReminders, sendReminder, supportedPushEndpoint } from '../scripts/push-delivery.mjs';

test('legacy reminders preserve only a valid time and do not grant push opt-in', () => {
  for (const time of ['00:00', '23:59']) assert.equal(isReminderTime(time), true);
  for (const time of ['24:00', '10:60', 1900]) assert.equal(isReminderTime(time), false);
  assert.equal(legacyReminderTime('{'), '19:00');
  assert.equal(legacyReminderTime('{"time":"25:00","enabled":true}'), '19:00');
  assert.equal(legacyReminderTime('{"time":"18:30","enabled":true,"device":true}'), '18:30');
});

test('push dispatch only addresses supported TLS providers and never follows redirects', async () => {
  assert.equal(supportedPushEndpoint('https://web.push.apple.com/abc'), true);
  assert.equal(supportedPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/abc'), true);
  assert.equal(supportedPushEndpoint('https://wns.notify.windows.com/abc'), true);
  for (const endpoint of ['https://127.0.0.1/private', 'http://fcm.googleapis.com/a',
    'https://fcm.googleapis.com.evil.test/abc', 'https://a@fcm.googleapis.com/abc',
    'https://fcm.googleapis.com:444/abc', 'https://fcm.googleapis.com/abc#fragment']) {
    assert.equal(supportedPushEndpoint(endpoint), false);
  }
  const keys = createECDH('prime256v1');
  const subscription = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/synthetic',
    keys: { p256dh: keys.generateKeys().toString('base64url'), auth: randomBytes(16).toString('base64url') },
  };
  const vapid = { ...webpush.generateVAPIDKeys(), subject: 'mailto:synthetic@example.test' };
  const send = (status) => sendReminder(subscription, vapid, async (endpoint, request) => {
    assert.equal(endpoint, subscription.endpoint);
    assert.equal(request.redirect, 'error');
    assert.equal(request.method, 'POST');
    assert.equal(String(request.headers.TTL), '600');
    assert.equal(request.headers['Content-Encoding'], 'aes128gcm');
    assert.equal(request.body.includes(Buffer.from('daily-reminder')), false, 'generic payload is encrypted');
    return new Response(null, { status });
  });
  assert.equal(await send(201), 'sent');
  assert.equal(await send(410), 'gone');
  await assert.rejects(send(503), /provider rejected/);
});

test('dispatch skips revoked reminder claims and prunes only the claimed revision on expiry', async () => {
  const claims = ['disabled', 'expired', 'accepted', 'failed'].map((endpoint) => ({
    subscription: { endpoint },
    revision: 'revision-' + endpoint,
  }));
  const pruned = [];
  const rpc = async (name, args) => {
    if (name === 'claim_push_reminders') return claims;
    if (name === 'push_reminder_is_current') return args.p_endpoint !== 'disabled';
    if (name === 'prune_push_reminder') pruned.push(args);
  };
  const result = await deliverReminders(rpc, async ({ endpoint }) => {
    assert.notEqual(endpoint, 'disabled');
    if (endpoint === 'failed') throw new Error('simulated outage');
    return endpoint === 'expired' ? 'gone' : 'sent';
  });
  assert.deepEqual(result, { sent: 1, gone: 1, skipped: 1, failed: 1 });
  assert.deepEqual(pruned, [{ p_endpoint: 'expired', p_revision: 'revision-expired' }]);
});
