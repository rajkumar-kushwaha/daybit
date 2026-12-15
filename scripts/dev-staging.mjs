import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stagingEnv, stagingProject, stagingUrl } from './staging-env.mjs';

const repo = fileURLToPath(new URL('../', import.meta.url));
const envPath = join(repo, '.env.staging.local');
const usePreview = process.argv.includes('--preview');
const port = usePreview ? 5175 : 5174;

async function run() {
  // 'wx' creates the template only if no staging file is already present.
  await writeFile(envPath, `VITE_SUPABASE_URL=${stagingUrl}\nVITE_SUPABASE_ANON_KEY=\n`, { flag: 'wx', mode: 0o600 })
    .catch((error) => { if (error.code !== 'EEXIST') throw error; });
  const env = stagingEnv(await readFile(envPath, 'utf8'));

  // Vite exposes process VITE_* values even when env files are disabled.
  for (const key of Object.keys(process.env)) {
    if (/^VITE_/i.test(key)) delete process.env[key];
  }
  Object.assign(process.env, env, { NODE_ENV: usePreview ? 'production' : 'development' });
  // Vite's debug logging can include the resolved environment.
  delete process.env.DEBUG;
  const [{ build, createServer, preview }, { default: react }] = await Promise.all([
    import('vite'),
    import('@vitejs/plugin-react'),
  ]);

  const config = {
    root: repo,
    configFile: false,
    envFile: false,
    mode: 'staging',
    cacheDir: 'node_modules/.vite-staging',
  };
  const network = {
    host: '127.0.0.1',
    port,
    strictPort: true,
    headers: {
      'Content-Security-Policy': `connect-src 'self' ws://127.0.0.1:${port} ${stagingUrl} wss://${stagingProject}.supabase.co`,
    },
  };
  if (usePreview) {
    const { pwa } = await import('../build/pwa.mjs');
    const outDir = await mkdtemp(join(tmpdir(), 'daybit-staging-preview-'));
    const buildConfig = { ...config, build: { outDir, emptyOutDir: true } };
    await build({ ...buildConfig, plugins: [react(), pwa()] });
    await preview({ ...buildConfig, preview: network });
  } else {
    const server = await createServer({ ...config, plugins: [react()], server: network });
    await server.listen();
  }
  console.log(`DAYBIT staging is serving the local checkout at http://127.0.0.1:${port}`);
}

run().catch((error) => {
  // Don't print raw environment contents or diagnostics that may embed values.
  const message = error instanceof Error && /^(Staging requires|Enter the staging)/.test(error.message)
    ? error.message
    : `Could not start local staging. Check that dependencies are installed and port ${port} is free.`;
  console.error(message);
  process.exitCode = 1;
});
