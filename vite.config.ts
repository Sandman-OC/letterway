import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Writes sw.js into the build: a service worker that stores every file of
 * this build on install and answers from that store, so the app opens with
 * no network. Its cache name is a hash of the file list and contents, so a
 * new build replaces the old files the next time the app opens online.
 */
function offlineServiceWorker(): Plugin {
  return {
    name: 'offline-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const publicDir = join(import.meta.dirname, 'public');
      const files = new Map<string, string | Uint8Array>();
      // The host reads files named with a leading underscore (_headers) and
      // never serves them, so storing them would fail the whole install.
      for (const name of readdirSync(publicDir)) {
        if (!name.startsWith('_')) files.set(name, readFileSync(join(publicDir, name)));
      }
      for (const [name, item] of Object.entries(bundle)) {
        files.set(name, item.type === 'chunk' ? item.code : item.source);
      }
      const urls = ['/', ...[...files.keys()].sort().map((f) => `/${f}`)];
      const hash = createHash('sha256');
      for (const name of [...files.keys()].sort()) hash.update(name).update(files.get(name)!);
      const version = hash.digest('hex').slice(0, 12);
      const source = readFileSync(join(import.meta.dirname, 'src', 'sw-template.js'), 'utf8')
        .replace('__VERSION__', version)
        .replace('__URLS__', JSON.stringify(urls));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  plugins: [react(), offlineServiceWorker()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
