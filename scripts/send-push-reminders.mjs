import { createClient } from '@supabase/supabase-js';
import { deliverReminders, sendReminder } from './push-delivery.mjs';

async function run() {
  const {
    DAYBIT_PUSH_SUPABASE_URL: url,
    DAYBIT_PUSH_SUPABASE_SERVICE_ROLE_KEY: key,
    DAYBIT_PUSH_VAPID_SUBJECT: subject,
    DAYBIT_PUSH_VAPID_PUBLIC_KEY: publicKey,
    DAYBIT_PUSH_VAPID_PRIVATE_KEY: privateKey,
  } = process.env;
  if (!url || !key || !subject || !publicKey || !privateKey) {
    throw new Error('Push worker configuration is missing.');
  }
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const rpc = async (name, args) => {
    const { data, error } = await supabase.rpc(name, args).abortSignal(AbortSignal.timeout(8_000));
    if (error) throw new Error('Push reminder RPC failed.');
    return data;
  };
  const result = await deliverReminders(rpc, (subscription) => sendReminder(subscription, { subject, publicKey, privateKey }));
  console.log('DAYBIT push results', result);
  if (result.failed) process.exitCode = 1;
}

run().catch(() => {
  console.error('DAYBIT push dispatch failed. Check the worker environment and database permissions.');
  process.exitCode = 1;
});
