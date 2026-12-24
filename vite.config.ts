import { createHash } from 'node:crypto';
import { defineConfig, type Plugin } from 'vite';

/** A service worker that keeps every file of the build, so that the page opens with no internet after the first time. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    generateBundle(_, bundle) {
      // The fonts also come as .woff for browsers that cannot run this page anyway.
      const files = ['./', 'manifest.webmanifest', 'icon.svg', ...Object.keys(bundle).filter((f) => !f.endsWith('.woff') && !f.includes('vite-browser-external'))];
      const version = createHash('sha256').update(files.join() + Object.values(bundle).map((b) => ('code' in b ? b.code : '')).join()).digest('hex').slice(0, 12);
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `const CACHE = 'touch-${version}';
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('touch-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit ?? fetch(e.request)));
});
`,
      });
    },
  };
}

export default defineConfig({ base: './', build: { target: 'es2022' }, plugins: [offline()] });
