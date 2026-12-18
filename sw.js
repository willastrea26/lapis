/* Lapis: offline support and updates.
   Every app file is saved on the device and opened from there: fast, works with no reception, and it doesn't ask
   GitHub for 60 files every time the app opens (GitHub Pages turns a busy office connection away with "429 Too Many Requests").
   A new version is noticed by this file changing (the CACHE name below goes up with every release). The browser checks this
   one file when Lapis opens; the new version saves itself in the background and waits. The app then shows
   "New version ready" (tap to switch), or switches by itself the next time Lapis is opened.
   Only Lapis's own files are touched; anything from another site goes straight through. */
const CACHE = 'lapis-app-v144';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/util.js', 'js/db.js', 'js/images.js', 'js/demo-data.js', 'js/store.js', 'js/ui.js', 'js/plans.js', 'js/map.js', 'js/weather.js', 'js/pdf.js', 'js/zip.js', 'js/send.js', 'js/before.js', 'js/items.js', 'js/report-options.js', 'js/markup.js', 'js/side.js',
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

// Libraries Lapis loads from cdnjs (the PDF maker), kept in their own cache so the iPad can make the report with no reception.
// The version is in each address, so a saved copy never goes stale; the cache survives app updates.
const VENDOR_CACHE = 'lapis-vendor-1';
const VENDOR = [
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
];
async function getVendor() {
  const c = await caches.open(VENDOR_CACHE);
  for (const u of VENDOR) {
    if (await c.match(u)) continue;
    try { const res = await fetch(u, { mode: 'cors' }); if (res.ok) await c.put(u, res); } catch (e) { /* offline: saved the first time it's used online */ }
  }
}
const busy = (res) => res.status === 429 || res.status >= 500;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// a new version: save the files one at a time (no burst), skipping the browser's own copy so nothing old sneaks in;
// if GitHub is busy, wait a moment and try again
async function getOne(c, f) {
  for (let i = 0; i < 3; i++) {
    try { const res = await fetch(f, { cache: 'no-cache' }); if (res.ok) return c.put(f, res); if (!busy(res)) return; } catch (e) { /* offline */ }
    await wait(800 * (i + 1));
  }
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(async (c) => { for (const f of FILES) await getOne(c, f); }).then(getVendor));
  // no skipWaiting here: an open Lapis keeps running the version it started with until the user taps "Refresh" (or reopens it)
});

self.addEventListener('message', (e) => { if (e.data === 'update') self.skipWaiting(); });

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('lapis-app-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// a file that isn't saved yet (or one that failed to save): from GitHub, kept for next time; one more try if GitHub is busy
async function fromNet(req, c, url) {
  for (let i = 0; i < 2; i++) {
    try {
      const res = await fetch(req);
      if (res.ok && res.type === 'basic' && !url.search) c.put(req, res.clone());
      if (res.ok || !busy(res) || i) return res;
    } catch (err) { if (i) return Response.error(); }
    await wait(900);
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (VENDOR.includes(req.url)) { // the PDF maker: the saved copy, or fetched and saved
    e.respondWith(caches.open(VENDOR_CACHE).then(async (c) => (await c.match(req.url)) || fetch(req).then((res) => { if (res.ok) c.put(req.url, res.clone()); return res; })));
    return;
  }
  if (url.origin !== self.location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? await c.match('index.html') : null);
    return hit || fromNet(req, c, url);
  })());
});
