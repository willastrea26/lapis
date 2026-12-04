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

  // Installable app + works offline (needs https, or localhost while testing)
  const secure = location.protocol === 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  if ('serviceWorker' in navigator && secure) navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Offline support not available', e));

  // Say so when Lapis can't reach its server and is running from the copy saved on this device
  if (location.protocol === 'http:' || location.protocol === 'https:') {
    const bar = document.createElement('div');
    bar.className = 'conn'; bar.hidden = true; bar.setAttribute('role', 'status');
    document.body.appendChild(bar);
    let wasOffline = false;
    const check = async () => {
      let offline;
      try {
        const r = await fetch('manifest.webmanifest?ping=' + Date.now(), { cache: 'no-store' });
        offline = r.headers.get('X-Lapis-Offline') === '1' || !r.ok;
      } catch (e) { offline = true; }
      if (offline) {
        wasOffline = true; bar.hidden = false; bar.className = 'conn off';
        bar.innerHTML = '<span class="conn-dot"></span><span>Offline · showing the copy saved on this device</span>';
      } else if (wasOffline) {
        bar.hidden = false; bar.className = 'conn on';
        bar.innerHTML = '<span class="conn-dot"></span><span>Back online</span><button type="button" class="conn-btn">Load latest</button>';
        bar.querySelector('button').onclick = () => location.reload();
      }
    };
    check();
    setInterval(check, 20000);
    window.addEventListener('online', check);
    window.addEventListener('focus', check);
  }
})(window.Lapis);
