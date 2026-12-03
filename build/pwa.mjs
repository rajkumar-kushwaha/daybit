import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const worker = new URL('./service-worker.js', import.meta.url);
const publicFiles = [
  '/manifest.webmanifest', '/manifest.json',
  '/icons/flame-icon-192.png', '/icons/flame-icon-512.png',
  '/icons/flame-maskable-192.png', '/icons/flame-maskable-512.png',
  '/icons/flame-apple-touch-icon.png', '/icons/flame-emblem.png', '/flame-favicon.png',
];
const hash = (value, encoding) => createHash('sha256').update(value).digest(encoding);

export function pwa() {
  return {
    name: 'daybit-pwa',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const template = readFileSync(worker, 'utf8');
        const html = bundle['index.html'];
        if (html?.type !== 'asset') this.error('The Daybit app shell is missing');

        const integrity = (source) => `sha256-${hash(source, 'base64')}`;
        const shell = `assets/daybit-shell-${hash(html.source, 'hex').slice(0, 20)}.html`;
        const files = [
          [`/${shell}`, integrity(html.source)],
          ...Object.values(bundle).filter((file) => file.fileName.startsWith('assets/'))
            .map((file) => [`/${file.fileName}`, integrity(file.type === 'chunk' ? file.code : file.source)]),
          ...publicFiles.map((path) => [path, integrity(readFileSync(new URL(`../public${path}`, import.meta.url)))]),
        ];
        const version = hash(template + JSON.stringify(files), 'hex').slice(0, 24);
        this.emitFile({ type: 'asset', fileName: shell, source: html.source });
        this.emitFile({
          type: 'asset', fileName: 'sw.js',
          source: template.replace('/* BUILD CONFIG */ null', JSON.stringify({ version, shell: `/${shell}`, files })),
        });
      },
    },
  };
}
