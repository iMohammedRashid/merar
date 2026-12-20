/* مرر · service worker: config.js from the network first, everything else from the cache */
const V = 'merar-1.0.0';
const SHELL = ['./', 'index.html', 'app.css', 'config.js', 'seed.js', 'data.js', 'core.js', 'pages-store.js', 'pages-ops.js', 'pages-hq.js', 'vendor/supabase.js', 'vendor/xlsx.full.min.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Supabase & fonts go straight to the network
  if (u.pathname.endsWith('/config.js')) {
    e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(V).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request).then((n) => { if (n.ok) { const c = n.clone(); caches.open(V).then((x) => x.put(e.request, c)); } return n; }).catch(() => caches.match('index.html'))));
});
