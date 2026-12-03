import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { shortcutPath, shortcutTab } from '../src/lib/appShortcuts.ts';

test('manifest shortcuts point to the expected tabs and survive URL cleanup', async () => {
  const manifest = JSON.parse(await readFile(new URL('../public/manifest.webmanifest', import.meta.url)));
  assert.deepEqual(manifest.shortcuts.map(({ url }) => shortcutTab(new URL(url, 'https://example.test').search)), [
    'today', 'grid', 'stats',
  ]);
  assert.equal(shortcutPath('/', '?tab=stats&code=synthetic'), '/?tab=stats');
  assert.equal(shortcutTab('?tab=invalid'), undefined);
});

async function worker(version, existing = [], failInstall = false) {
  const source = await readFile(new URL('../build/service-worker.js', import.meta.url), 'utf8');
  const shell = `/assets/shell-${version}.html`;
  const bundle = `/assets/app-${version}.js`;
  const caches = new Map(existing.map((key) => [key, new Map()]));
  const handlers = new Map();
  let skipped = 0;
  runInNewContext(source.replace('/* BUILD CONFIG */ null', JSON.stringify({
    version, shell, files: [[shell, ''], [bundle, '']],
  })), {
    Request, URL, Response,
    self: { location: { origin: 'https://example.test' }, clients: { claim: async () => {} },
      addEventListener: (type, callback) => handlers.set(type, callback),
      skipWaiting: async () => { skipped++; } },
    caches: {
      async keys() { return [...caches.keys()]; },
      async delete(key) { return caches.delete(key); },
      async open(key) {
        if (!caches.has(key)) caches.set(key, new Map());
        return {
          async addAll(requests) {
            if (failInstall) throw new Error('missing asset');
            for (const request of requests) caches.get(key).set(new URL(request.url).pathname, new Response(request.url));
          },
          async match(path) { return caches.get(key).get(path)?.clone(); },
        };
      },
    },
    fetch: async () => { throw new Error('offline'); },
  });
  function event(type, details = {}) {
    let result;
    const receive = (promise) => { result = promise; };
    handlers.get(type)({ ...details, waitUntil: receive, respondWith: receive });
    return result;
  }
  return { caches, event, skipped: () => skipped, shell, bundle };
}

test('the first offline navigation uses the precached shell and matching bundle', async () => {
  const { event, shell, bundle } = await worker('one');
  await event('install');
  await event('activate');
  const get = (path, mode = 'cors') => event('fetch', {
    request: { method: 'GET', mode, url: `https://example.test${path}` },
  });
  assert.equal(await (await get('/?tab=today', 'navigate')).text(), `https://example.test${shell}`);
  assert.equal(await (await get(bundle)).text(), `https://example.test${bundle}`);
  assert.equal(get('/rest/v1/habits'), undefined);
  assert.equal(get('/auth/v1/user'), undefined);
});

test('updates wait for consent and failed precache leaves the incumbent cache intact', async () => {
  const failed = await worker('two', ['daybit-release-one'], true);
  await assert.rejects(failed.event('install'), /missing asset/);
  assert.equal(failed.caches.has('daybit-release-one'), true);

  const staged = await worker('two', ['daybit-release-one', 'unrelated-cache']);
  await staged.event('install');
  assert.equal(staged.skipped(), 0);
  assert.equal(staged.caches.has('daybit-release-one'), true);
  await staged.event('message', { data: { type: 'SKIP_WAITING' } });
  assert.equal(staged.skipped(), 1);
  await staged.event('activate');
  assert.deepEqual([...staged.caches.keys()], ['unrelated-cache', 'daybit-release-two']);
});
