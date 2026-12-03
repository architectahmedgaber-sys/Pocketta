// Offline support: keep the app's files on the phone, update them in the background.
const CACHE = 'pocketta-v1.37.1';
const FILES = ['./', './index.html', './styles.css', './fonts/Cairo.woff2', './manifest.webmanifest', './js/app.js', './js/core.js', './js/store.js', './js/share.js', './js/i18n.js', './js/ar-dict.js', './js/plan.js', './js/ai.js', './js/miqrish.js', './js/countries.js', './js/sync.js', './js/crypto.js', './js/privacy.js', './js/extras.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first so updates arrive when online; the cache answers when offline.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // cache: 'no-cache' asks the server whether the file changed, so the browser's own HTTP cache (GitHub Pages keeps files 10 minutes) never serves an old copy.
  e.respondWith(
    fetch(e.request.url, { cache: 'no-cache' }).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'))),
  );
});
