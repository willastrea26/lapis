/* Lapis: start-up */
(async function (L) {
  'use strict';
  L.view = document.getElementById('app');
  document.body.dataset.mode = L.UI.mode(); // field (iPad, phone) or office (computer): see UI.mode

  // back buttons: data-back="#/somewhere" or "history"; install buttons: data-install
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-install]')) { e.preventDefault(); L.UI.install.open(); return; }
    const b = e.target.closest('[data-back]');
    if (!b) return;
    e.preventDefault();
    const to = b.getAttribute('data-back');
    if (to === 'history') history.back(); else location.hash = to;
  });
  // keep the browser's install prompt for our own "Install Lapis" button
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); L.UI.install.prompt = e; if (L.side) L.side.render(); });
  window.addEventListener('appinstalled', () => { L.UI.install.prompt = null; L.UI.toast('Lapis installed'); if (L.side) L.side.render(); });
  // desktop: each page's title row stays at the top as you scroll; it gets a hairline once it's stuck there
  const markStuck = () => {
    const t = L.view.querySelector('.topbar');
    document.body.classList.toggle('tb-stuck', !!t && t.offsetParent !== null && scrollY > 0 && t.getBoundingClientRect().top < 1);
  };
  window.addEventListener('scroll', markStuck, { passive: true }); // browsers send scroll events at most once a frame
  window.addEventListener('hashchange', () => setTimeout(markStuck, 60)); // after the new screen has drawn

  try {
    await L.store.init();
  } catch (e) {
    console.error(e);
    L.view.innerHTML = '<div class="page"><div class="notice warn">' + L.UI.icon.info +
      '<div>Lapis couldn’t start: ' + L.U.esc(e.message || e) + '. Try a recent Chrome, Edge or Safari, and not a private window.</div></div></div>';
    return;
  }
  L.router.start();
  setTimeout(() => L.store.warmDemo(), 800);
  setTimeout(() => { L.send.run(); }, 1500); // anything still waiting to go to Dropbox (the projects lists pull new jobs in themselves)

  // Installable app + works offline (needs https, or localhost while testing)
  const secure = location.protocol === 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const bar = document.createElement('div'); // one small message at the bottom: offline, back online, or a new version
  bar.className = 'conn'; bar.hidden = true; bar.setAttribute('role', 'status');
  document.body.appendChild(bar);
  let newVersion = null; // the waiting new version, once it's saved on this device
  const say = (cls, text, btn) => {
    bar.hidden = false; bar.className = 'conn ' + cls;
    bar.innerHTML = '<span class="conn-dot"></span><span>' + text + '</span>' + (btn ? '<button type="button" class="conn-btn">' + btn + '</button>' : '');
  };
  const showNew = () => { if (newVersion) { say('on', 'New version of Lapis ready', 'Refresh'); bar.querySelector('button').onclick = () => newVersion.postMessage('update'); } };

  // Updates (see sw.js): Lapis opens from the copy saved on this device. When a new version has saved itself in the background,
  // the message above offers "Refresh"; if it's ignored, the new version is switched in the next time Lapis is opened.
  if ('serviceWorker' in navigator && secure) {
    const sw = navigator.serviceWorker;
    const hadOne = !!sw.controller; // false on the very first visit: nothing to switch from, so no reload
    let switching = false;
    sw.addEventListener('controllerchange', () => { if (hadOne && !switching) { switching = true; location.reload(); } });
    sw.register('sw.js').then((reg) => {
      if (reg.waiting && hadOne) { reg.waiting.postMessage('update'); return; } // saved last time, not switched yet: switch now, as Lapis opens
      const watch = (w) => w && w.addEventListener('statechange', () => { if (w.state === 'installed' && sw.controller) { newVersion = w; showNew(); } });
      watch(reg.installing);
      reg.addEventListener('updatefound', () => watch(reg.installing));
      // an iPad can leave Lapis open for days: look for a new version when it comes back to the front (at most every 30 minutes), and hourly
      let last = Date.now();
      const look = () => { if (Date.now() - last > 30 * 60000) { last = Date.now(); reg.update().catch(() => {}); } };
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') look(); });
      setInterval(() => { last = 0; look(); }, 60 * 60000);
    }).catch((e) => console.warn('Offline support not available', e));
  }

  // Offline: the device says when it loses or gets back its connection (no asking the server, which counts against GitHub's limit)
  window.addEventListener('offline', () => say('off', 'Offline · using the copy saved on this device'));
  window.addEventListener('online', () => {
    if (newVersion) return showNew();
    say('on', 'Back online'); setTimeout(() => { if (!newVersion && navigator.onLine) bar.hidden = true; }, 4000);
  });
  if (!navigator.onLine) say('off', 'Offline · using the copy saved on this device');
})(window.Lapis);
