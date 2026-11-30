/* Corody service worker: lets the app be installed, and shows the last copy of the app if the network drops. */
const CACHE = 'corody-v1';
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(['app.html', 'img/icon-192.png'])).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok && new URL(e.request.url).pathname.endsWith('app.html')) { const c = r.clone(); caches.open(CACHE).then(x => x.put('app.html', c)); } return r; })
    .catch(() => caches.match('app.html')));
});
