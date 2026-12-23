// Hands out the files the loading screen has already fetched and kept (src/game/download.js). Anything not kept goes to the network as usual.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== location.origin || q.cache === 'no-cache' || !/^\/(models|tex|sfx|ui|audio|story|fonts)\//.test(u.pathname)) return;
  e.respondWith((async () => {
    const hit = await (await caches.open('lakhey-assets')).match(u.pathname); if (!hit) return fetch(q);
    const range = /bytes=(\d+)-(\d*)/.exec(q.headers.get('range') || ''); if (!range) return hit; // a film is asked for in pieces
    const b = await hit.blob(), a = +range[1], z = range[2] ? Math.min(+range[2], b.size - 1) : b.size - 1;
    return new Response(b.slice(a, z + 1), { status: 206, headers: { 'content-type': hit.headers.get('content-type'), 'content-range': `bytes ${a}-${z}/${b.size}`, 'content-length': String(z - a + 1), 'accept-ranges': 'bytes' } });
  })());
});
