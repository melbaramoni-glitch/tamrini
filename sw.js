/* ============================================================
   sw.js · offline shell + prayer-time cache
   ------------------------------------------------------------
   The app must open and log a set with no network at all, so
   the whole shell is precached on install. Prayer times are the
   only network dependency: network-first, cached copy after.
   ============================================================ */

const VERSION = 'tamrini-v3.2.0';
const SHELL = [
  './', './index.html', './styles.css?v=5', './tokens.css?v=5', './components.css?v=5', './app.css?v=5',
  './app.js?v=5', './ui.js?v=5', './store.js?v=5', './programme.js?v=5', './prayer.js?v=5', './views.js?v=5', './session.js?v=5',
  './routines.js?v=5', './tracker.js?v=5', './trackerViews.js?v=5', './library.js?v=5', './camera.js?v=5', './motion.js?v=5',
  './manifest.webmanifest', './cairo-arabic.woff2', './cairo-latin.woff2',
  './icon.svg', './icon-192.png', './icon-512.png', './apple-touch-icon-180.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(SHELL);
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function cacheFirst(request) {
  const cache = await caches.open(VERSION);
  const hit = await cache.match(request, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(request);
  if (res && res.ok && res.type === 'basic') cache.put(request, res.clone());
  return res;
}

async function networkFirst(request, timeout = 6000) {
  const cache = await caches.open(VERSION);
  try {
    const res = await Promise.race([
      fetch(request),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), timeout))
    ]);
    if (res && res.ok) cache.put(request, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
}

async function navigation(request) {
  try {
    return await networkFirst(request, 5000);
  } catch {
    const cache = await caches.open(VERSION);
    return (await cache.match('index.html')) || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin !== self.location.origin) {
    if (url.hostname.endsWith('aladhan.com')) event.respondWith(networkFirst(req));
    return;
  }
  if (req.mode === 'navigate') { event.respondWith(navigation(req)); return; }
  // code and styles always come from the network when there is one, so a
  // deploy lands on the first visit instead of waiting for a cache to expire
  if (req.destination === 'script' || req.destination === 'style' || req.destination === 'worker') {
    event.respondWith(networkFirst(req, 3500));
    return;
  }
  event.respondWith(cacheFirst(req));
});
