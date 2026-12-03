/* Lapis: hash router. Each screen gets a fresh container so old listeners don't pile up. */
(function (L) {
  'use strict';
  const routes = [
    [/^#\/signin$/, () => L.screens.signin()],
    [/^#\/jobs$/, () => L.screens.jobs()],
    [/^#\/jobs\/new$/, () => L.screens.newJob()],
    [/^#\/jobs\/archived$/, () => L.screens.archived()],
    [/^#\/job\/([^/]+)\/camera$/, (id) => L.screens.camera(id)],
    [/^#\/job\/([^/]+)\/review$/, (id) => L.screens.review(id)],
    [/^#\/job\/([^/]+)\/report\/preview$/, (id) => L.screens.reportPreview(id)],
    [/^#\/job\/([^/]+)\/report\/photos$/, (id) => L.screens.choosePhotos(id)],
    [/^#\/job\/([^/]+)(?:\/(photos|plans|map|locations|details|report))?$/, (id, tab) => L.screens.job(id, tab)],
    [/^#\/photo\/([^/]+)$/, (id) => L.screens.photo(id)],
    [/^#\/settings(?:\/(\w+))?$/, (sec) => L.screens.settings(sec)],
  ];
  let cleanup = null;

  async function resolve() {
    const h = location.hash || '#/jobs';
    if (!L.store.session && h !== '#/signin') { location.replace('#/signin'); return; }
    if (L.store.session && h === '#/signin') { location.replace('#/jobs'); return; }
    if (cleanup) { try { cleanup(); } catch (e) { console.warn(e); } cleanup = null; }
    document.querySelectorAll('.sheet-backdrop').forEach((s) => s.remove());
    const fresh = L.view.cloneNode(false);
    L.view.replaceWith(fresh);
    L.view = fresh;
    document.body.dataset.screen = '';
    window.scrollTo(0, 0);
    for (const [re, fn] of routes) {
      const m = h.match(re);
      if (m) {
        try {
          const r = await fn(...m.slice(1));
          if (typeof r === 'function') cleanup = r;
        } catch (e) {
          console.error(e);
          L.view.innerHTML = '<div class="page"><div class="notice warn">' + L.UI.icon.info + '<div>Something went wrong on this screen: ' + L.U.esc(e.message) + '</div></div></div>';
        }
        if (L.side) L.side.render();
        return;
      }
    }
    location.replace('#/jobs');
  }

  L.router = {
    start() { window.addEventListener('hashchange', resolve); resolve(); },
    refresh: resolve,
  };
})(window.Lapis);
