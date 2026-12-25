/* Offline: Programmdateien und Schrift liegen auf dem Gerät. Bei jeder neuen Version V erhöhen. */
const V = 'os27-9', FONT = 'os27-font2';
const FILES = ['./', 'style.css', 'app.js', 'store.js', 'geld.js', 'rueck.js', 'etf.js', 'config.js', 'widget.js', 'widget-start.js', 'manifest.webmanifest', 'icons/tab.png', 'icons/192.png', 'icons/apple-touch-icon.png'];
addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('os27-') && x != V && x != FONT).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method != 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.open(FONT).then(async c => { const h = await c.match(r); if (h) return h; const n = await fetch(r); if (n.ok) c.put(r, n.clone()); return n }));
    return;
  }
  if (u.origin != location.origin || /\/(auth|rest)\/v1\//.test(u.pathname)) return;
  e.respondWith(caches.open(V).then(async c => (await c.match(r.mode == 'navigate' ? './' : r, { ignoreSearch: true })) || fetch(r)));
});
