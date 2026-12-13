/* SplitLedger service worker: cache-first app shell, background refresh */
const CACHE = 'splitledger-v1.3.0';
const SHELL = ['./', 'index.html', 'styles.css', 'ledger.js', 'app.js', 'manifest.json', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter(k => k !== CACHE);
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    // After an update, reload open windows so they pick up the fresh files
    if (old.length) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
  })());
});

async function fromCache(e, key, netReq) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(key, { ignoreSearch: true });
  const net = fetch(netReq, { cache: 'no-cache' })
    .then(res => { if (res.ok && !res.redirected && res.type === 'basic') cache.put(key, res.clone()); return res; })
    .catch(() => null);
  if (hit) { e.waitUntil(net); return hit; }
  return (await net) || new Response('Offline', { status: 503 });
}

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;
  const scope = new URL(self.registration.scope).pathname;
  if (req.mode === 'navigate') {
    // Only the app's own page is served from cache; any other address goes to the network untouched
    if (url.pathname !== scope && url.pathname !== scope + 'index.html') return;
    e.respondWith(fromCache(e, 'index.html', new Request(scope + 'index.html')));
    return;
  }
  e.respondWith(fromCache(e, req, req));
});
