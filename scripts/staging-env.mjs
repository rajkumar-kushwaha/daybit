import { parseEnv } from 'node:util';

export const stagingProject = 'kledrfcsyhofbwwkmsst';
export const stagingUrl = `https://${stagingProject}.supabase.co`;

function isPublicKey(key) {
  if (/^sb_publishable_[A-Za-z0-9_-]{16,}$/.test(key)) return true;
  const parts = key.split('.');
  if (parts.length !== 3 || parts.some((part) => !/^[A-Za-z0-9_-]+$/.test(part))) return false;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
    return payload?.role === 'anon' && payload?.ref === stagingProject;
  } catch {
    return false;
  }
}

export function stagingEnv(source) {
  // Parse just this file without expansion or inherited environment values.
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key, VITE_PUSH_PUBLIC_KEY: pushKey } = parseEnv(source);
  if (url !== stagingUrl && url !== stagingUrl + '/') {
    throw new Error('Staging requires the exact daybit-staging Project URL in .env.staging.local.');
  }
  if (!key || !isPublicKey(key)) {
    throw new Error('Enter the staging publishable key or a staging anon key in .env.staging.local.');
  }
  if (pushKey && !/^B[A-Za-z0-9_-]{86}$/.test(pushKey)) {
    throw new Error('Enter only the staging public VAPID key in .env.staging.local.');
  }
  return {
    VITE_SUPABASE_URL: stagingUrl,
    VITE_SUPABASE_ANON_KEY: key,
    ...(pushKey ? { VITE_PUSH_PUBLIC_KEY: pushKey } : {}),
  };
}
