/* Lapis: offline support.
   App files come from the network whenever it's there (so updates show straight away)
   and from this copy when it isn't (a basement or a rural site with no reception).
   Only Lapis's own files are touched; anything from another site goes straight through. */
const CACHE = 'lapis-app-v104';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/util.js', 'js/db.js', 'js/images.js', 'js/demo-data.js', 'js/store.js', 'js/ui.js', 'js/plans.js', 'js/map.js', 'js/weather.js', 'js/side.js',
  'js/screens/signin.js', 'js/screens/jobs.js', 'js/screens/job.js', 'js/screens/camera.js', 'js/screens/photo.js',
  'js/screens/review.js', 'js/screens/choose.js', 'js/screens/report.js', 'js/screens/settings.js', 'js/router.js', 'js/app.js',
  'assets/fonts/Plain-Regular.woff2', 'assets/fonts/Plain-Medium.woff2',
  'assets/brand/lapis-logo-horizontal-blue.svg', 'assets/brand/lapis-logo-horizontal-white.svg', 'assets/brand/lapis-logo-stacked-white.svg',
  'assets/brand/lapis-logo-horizontal-no-tile-white.svg', 'assets/brand/lapis-wordmark-blue.svg', 'assets/brand/lapis-wordmark-white.svg', 'assets/brand/lapis-logo-horizontal-no-tile-blue.svg',
  'assets/brand/lapis-mark-blue.svg', 'assets/brand/lapis-mark-white.svg', 'assets/brand/astrea-logo-white.png', 'assets/brand/astrea-logo-blue.png',
  'assets/icons/favicon.svg', 'assets/icons/favicon.ico', 'assets/icons/apple-touch-icon.png',
  'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/icon-maskable-512.png',
  'assets/art/survey-a.png', 'assets/art/survey-b.png', 'assets/art/bridge-deck.png', 'assets/art/bridge-pier.png',
  'assets/art/pipes-a.png', 'assets/art/pipes-b.png', 'assets/art/pipes-c.png', 'assets/art/contours.svg', 'assets/art/contours-page-1.svg', 'assets/art/contours-page-2.svg', 'assets/art/contours-page-3.svg',
  'assets/art/tile-on-site.svg', 'assets/art/tile-sign-off.svg', 'assets/art/tile-photos.svg', 'assets/art/tile-issued.svg', 'assets/art/scene-dilap.svg',
];

// GitHub Pages sometimes answers "429 Too Many Requests" (or a 5xx) for a moment instead of the file, which showed on the iPad as a
// broken picture. So: save the files one at a time (no burst of 60 requests), and when the server is busy use the saved copy,
// or wait a moment and ask once more.
const busy = (res) => res.status === 429 || res.status >= 500;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function getOne(c, f) {
  for (let i = 0; i < 3; i++) {
    try { const res = await fetch(f, { cache: 'no-cache' }); if (res.ok) return c.put(f, res); if (!busy(res)) return; } catch (e) { /* offline */ }
    await wait(800 * (i + 1));
  }
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then(async (c) => { for (const f of FILES) await getOne(c, f); })
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('lapis-app-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Anything served from the saved copy because there's no connection is labelled, so the app can say "offline copy" instead of silently showing old files.
function fromCopy(res) {
  if (!res) return Response.error();
  const h = new Headers(res.headers); h.set('X-Lapis-Offline', '1');
  return res.blob().then((b) => new Response(b, { status: res.status, statusText: res.statusText, headers: h }));
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const keep = (res) => { if (res.ok && res.type === 'basic' && !url.search) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; };
  const ask = () => fetch(req, { cache: 'no-cache' }); // always ask the server if there's a newer file (GitHub lets browsers keep files 10 minutes)
  e.respondWith((async () => {
    let res = null;
    try { res = await ask(); } catch (err) { /* no connection */ }
    if (res && (res.ok || !busy(res))) return keep(res);
    const hit = await caches.match(req, { ignoreSearch: true });
    if (res) { // the server is busy: the saved copy if there is one, otherwise one more try after a moment
      if (hit) return hit;
      await wait(900);
      try { return keep(await ask()); } catch (err) { return res; }
    }
    return fromCopy(hit || (req.mode === 'navigate' ? await caches.match('index.html') : null));
  })());
});
