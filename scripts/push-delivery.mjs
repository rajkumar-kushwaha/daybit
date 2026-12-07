import webpush from 'web-push';

export function supportedPushEndpoint(endpoint) {
  try {
    const url = new URL(endpoint);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) return false;
    return ['fcm.googleapis.com', 'updates.push.services.mozilla.com'].includes(url.hostname)
      || /^[a-z0-9-]+\.push\.apple\.com$/.test(url.hostname)
      || /^[a-z0-9-]+\.notify\.windows\.com$/.test(url.hostname);
  } catch {
    return false;
  }
}

export async function sendReminder(subscription, vapidDetails, fetchRequest = fetch) {
  if (!supportedPushEndpoint(subscription.endpoint)) return 'gone';
  const request = webpush.generateRequestDetails(subscription, JSON.stringify({ kind: 'daily-reminder' }), {
    vapidDetails, contentEncoding: 'aes128gcm', TTL: 600,
  });
  const response = await fetchRequest(request.endpoint, {
    method: request.method,
    headers: request.headers,
    body: request.body,
    redirect: 'error',
    signal: AbortSignal.timeout(8_000),
  });
  await response.body?.cancel();
  if (response.status === 404 || response.status === 410) return 'gone';
  if (!response.ok) throw new Error('Push provider rejected a reminder.');
  return 'sent';
}

export async function deliverReminders(rpc, send) {
  const claims = await rpc('claim_push_reminders');
  const totals = { sent: 0, gone: 0, skipped: 0, failed: 0 };
  for (let offset = 0; offset < claims.length; offset += 10) {
    await Promise.all(claims.slice(offset, offset + 10).map(async ({ subscription, revision }) => {
      const args = { p_endpoint: subscription.endpoint, p_revision: revision };
      try {
        if (!await rpc('push_reminder_is_current', args)) {
          totals.skipped++;
        } else if (await send(subscription) === 'gone') {
          await rpc('prune_push_reminder', args);
          totals.gone++;
        } else {
          totals.sent++;
        }
      } catch {
        // Endpoints and provider error bodies can contain subscription secrets.
        totals.failed++;
      }
    }));
  }
  return totals;
}
