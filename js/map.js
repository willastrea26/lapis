/* Lapis: photo map, like SiteCam's Map tab.
   Every photo taken in Lapis records where it was taken (GPS). This shows the job's photos on a satellite or street map;
   photos close together are grouped into one circle with a count, and clicking a circle zooms in until they split up.
   Clicking a single photo shows it with its comment and a link to open it.
   The map code (Leaflet) and the map pictures load from the internet, so the map needs a connection;
   the photos keep their locations offline and appear on the map once you're back online. */
(function (L) {
  'use strict';
  const U = L.U, UI = L.UI;
  const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/';
  // Map pictures: satellite from Esri World Imagery, streets from OpenStreetMap.
  // Check both providers' terms (or switch to a paid one) before the app goes live to the team.
  const LAYERS = {
    satellite: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', attr: 'Imagery © Esri, Maxar, Earthstar Geographics' },
    map: { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', attr: '© OpenStreetMap contributors' },
  };

  const add = (tag, attrs) => new Promise((resolve, reject) => {
    const el = document.createElement(tag);
    Object.assign(el, attrs);
    el.onload = resolve;
    el.onerror = () => { el.remove(); reject(new Error('offline')); };
    document.head.appendChild(el);
  });
  let ready = null;
  const load = () => ready || (ready = Promise.all([
    add('link', { rel: 'stylesheet', href: CDN + 'leaflet/1.9.4/leaflet.css' }),
    add('link', { rel: 'stylesheet', href: CDN + 'leaflet.markercluster/1.5.3/MarkerCluster.css' }),
  ]).then(() => add('script', { src: CDN + 'leaflet/1.9.4/leaflet.js' }))
    .then(() => add('script', { src: CDN + 'leaflet.markercluster/1.5.3/leaflet.markercluster.js' }))
    .then(() => window.L) // Leaflet's own global; Lapis keeps to window.Lapis, so the two never clash
    .catch((e) => { ready = null; throw e; }));

  // a group of photos taken close together: a circle with how many (ring: Colour by device, the share from each device around it)
  const dot = (LF, n, ring) => {
    const s = n < 10 ? 38 : n < 100 ? 44 : 50;
    return LF.divIcon({ html: (ring ? '<i class="pmap-ring" style="background:' + ring + '"></i>' : '') + '<span>' + n + '</span>',
      className: 'pmap-dot' + (ring ? ' tinted' : ''), iconSize: [s, s] });
  };
  // one photo: a pin whose tip sits exactly where it was taken (blue, or its device's colour)
  const PIN = '<svg viewBox="0 0 28 40" aria-hidden="true"><path d="M14 1.5C7.1 1.5 1.5 7 1.5 13.9c0 8.9 11 22.6 11.5 23.2a1.3 1.3 0 0 0 2 0c.5-.6 11.5-14.3 11.5-23.2C26.5 7 20.9 1.5 14 1.5z"/><circle cx="14" cy="14" r="4.6"/></svg>';
  const pin = (LF, colour) => LF.divIcon({ html: colour ? PIN.replace('<svg ', '<svg style="--pin:' + colour + '" ') : PIN, className: 'pmap-pin',
    iconSize: [28, 40], iconAnchor: [14, 38], popupAnchor: [0, -44] }); // anchor = the pin's tip; the popup sits just above the pin

  // Colour by device: the devices a project's photos came from. Each iPad sets the job up as its own copy, and each photo keeps the
  // copy it was taken in (photo.copy_id; who shared it and its number: job.copies). Named by who shared it, with the project
  // number (or iPad 1, 2) when one person used more than one. Photos brought in before Lapis kept this: Not sorted yet, in grey.
  const COLOURS = ['#1F68DB', '#00C99A', '#F29D0C', '#E5487A', '#8A63F0', '#0FA3C7'];
  const devicesOf = (job, photos) => {
    const copies = job.copies || {}, seen = [];
    photos.forEach((p) => { const k = p.copy_id || ''; if (!seen.includes(k)) seen.push(k); });
    const list = Object.keys(copies).filter((k) => seen.includes(k)).concat(seen.filter((k) => k && !copies[k]), seen.includes('') ? [''] : []);
    const who = (k) => (copies[k] && copies[k].who) || 'Someone', num = (k) => (copies[k] && copies[k].number) || '';
    return list.map((k, i) => {
      let name = k ? who(k) : 'Not sorted yet';
      const same = list.filter((x) => x && who(x) === who(k));
      if (k && same.length > 1) name += ' · ' + (num(k) && new Set(same.map(num)).size === same.length ? num(k) : 'iPad ' + (same.indexOf(k) + 1));
      return { k, name, colour: k ? COLOURS[i % COLOURS.length] : '#8A96A8', photos: photos.filter((p) => (p.copy_id || '') === k) };
    });
  };
  // a group's ring: each device's share of its photos, in the devices' colours
  const ringOf = (devs, markers) => {
    let at = 0;
    const parts = devs.map((d) => ({ c: d.colour, n: markers.filter((m) => m.options.dev === d.k).length })).filter((x) => x.n);
    return 'conic-gradient(' + parts.map((x) => { const a = at; at += (x.n / markers.length) * 100; return x.c + ' ' + a + '% ' + at + '%'; }).join(', ') + ')';
  };

  const popup = (p, n, dev) => {
    const loc = L.store.get('locations', p.location_id);
    return '<div class="pmap-pop"><img data-photo-src="' + p.id + '" alt="">' +
      '<div class="pmap-pop-t"><b>Photo ' + n + '</b> · ' + U.esc(loc ? loc.name : 'No location') + '</div>' +
      '<div class="pmap-pop-c">' + (p.comment ? U.esc(p.comment) : '<span class="muted">No comment yet</span>') + '</div>' +
      '<div class="pmap-pop-m">' + U.fmtDateTime(p.taken_at) + (p.gps_accuracy_m ? ' · within ' + Math.round(p.gps_accuracy_m) + ' m' : '') + '</div>' +
      (dev ? '<div class="pmap-pop-d"><i style="background:' + dev.colour + '"></i>' + U.esc(dev.name) + '</div>' : '') +
      '<a class="pmap-pop-go" href="#/photo/' + p.id + '">Open photo' + UI.icon.arrow + '</a></div>';
  };

  // Draw a job's photo map into `el`. Returns a cleanup function for when the screen changes.
  L.photoMap = {
    mount(el, job) {
      const S = L.store;
      const order = S.reportOrder(job.id);
      const located = order.map((p, i) => ({ p, n: i + 1 })).filter((x) => x.p.latitude != null && x.p.longitude != null);
      const missing = order.length - located.length;
      // Colour by device: offered when the photos came from more than one device (or a combined project's photos aren't sorted yet)
      const devs = devicesOf(job, order), devOf = new Map(devs.map((d) => [d.k, d]));
      const canTint = devs.length > 1 || (devs.length === 1 && !devs[0].k && (job.merged_ids || []).length > 0);
      let tint = canTint && localStorage.getItem('lapis.map-by-device') === '1';
      const onMap = (d) => {
        const n = d.photos.length, m = d.photos.filter((p) => p.latitude != null && p.longitude != null).length;
        return m === n ? String(n) : m ? m + ' of ' + n + ' on the map' : n + ', none on the map';
      };
      // why a device's photos aren't on the map: the reason its camera kept (the most common first, with how many when there's more than one)
      const whyOff = (d) => {
        const off = d.photos.filter((p) => p.latitude == null || p.longitude == null);
        if (!off.length) return '';
        const by = new Map();
        off.forEach((p) => { const k = WHY_KEY[p.gps_issue] ? p.gps_issue : 'other'; by.set(k, (by.get(k) || 0) + 1); });
        const list = [...by.entries()].sort((a, b) => b[1] - a[1]);
        return '<p class="pmap-why">' + (list.length === 1 ? 'Why: ' + U.esc(WHY_KEY[list[0][0]])
          : list.map(([k, n]) => '<b>' + n + '</b> ' + U.esc(WHY_KEY[k])).join('<br>')) + '</p>';
      };
      // the key: what a pin and a circle mean, and with Colour by device, each device's colour
      const key = () => '<div class="pmap-key' + (tint ? ' tint' : '') + '"><span>' + PIN + 'One photo</span><span><i class="pmap-key-dot">2</i>Photos taken close together</span>' +
        (canTint ? '<button type="button" class="pmap-tint" role="switch" aria-checked="' + tint + '"><i></i>Colour by device</button>' +
          (tint ? devs.map((d) => '<span class="pmap-dev"><i style="background:' + d.colour + '"></i><b>' + U.esc(d.name) + '</b><em>' + onMap(d) + '</em></span>' + whyOff(d)).join('') +
            (devOf.has('') ? '<p class="pmap-note">To sort these, open the iPads’ zips again (Open project). Nothing else changes.</p>' : '') : '') : '') + '</div>';
      el.innerHTML = '<p class="small muted pmap-sum">' +
        (order.length ? U.plural(located.length, 'photo') + ' on the map' + (missing ? ' · ' + missing + ' without a location' : '')
          : 'No photos yet. Each photo records where it was taken, and shows up here.') + '</p>' +
        '<div class="pmap"><div class="pmap-canvas"></div>' +
          '<div class="pmap-toggle" role="group" aria-label="Map type"><button type="button" data-layer="map">Map</button><button type="button" data-layer="satellite" class="on">Satellite</button></div>' +
          (located.length ? key() : '') +
          '<div class="pmap-status">' + (located.length ? 'Loading the map…' : 'No photo locations yet.') + '</div></div>';
      const status = el.querySelector('.pmap-status');
      if (!located.length) return null;
      let map = null, gone = false, draw = null;
      el.querySelector('.pmap').addEventListener('click', (e) => {
        if (!e.target.closest('.pmap-tint')) return;
        tint = !tint;
        localStorage.setItem('lapis.map-by-device', tint ? '1' : '0');
        el.querySelector('.pmap-key').outerHTML = key();
        el.querySelector('.pmap-tint').focus();
        if (draw) draw();
      });
      load().then((LF) => {
        if (gone || !el.isConnected) return;
        map = LF.map(el.querySelector('.pmap-canvas'), { zoomControl: false, maxZoom: 21 });
        LF.control.zoom({ position: 'topright' }).addTo(map);
        const tiles = {};
        Object.keys(LAYERS).forEach((k) => { tiles[k] = LF.tileLayer(LAYERS[k].url, { attribution: LAYERS[k].attr, maxNativeZoom: 19, maxZoom: 21 }); });
        let current = 'satellite';
        tiles[current].addTo(map);
        // the pins and circles, drawn again when Colour by device is switched
        let group = null;
        draw = () => {
          if (group) map.removeLayer(group);
          group = LF.markerClusterGroup({
            showCoverageOnHover: false, maxClusterRadius: 44, spiderfyOnMaxZoom: true,
            iconCreateFunction: (c) => dot(LF, c.getChildCount(), tint ? ringOf(devs, c.getAllChildMarkers()) : ''),
          });
          located.forEach(({ p, n }) => {
            const dv = devOf.get(p.copy_id || '');
            const m = LF.marker([p.latitude, p.longitude], { icon: pin(LF, tint ? dv.colour : ''), title: 'Photo ' + n, dev: dv.k });
            m.bindPopup(() => popup(p, n, devs.length > 1 ? dv : null), { maxWidth: 260, minWidth: 230, className: 'pmap-popup' });
            group.addLayer(m);
          });
          map.addLayer(group);
        };
        draw();
        map.fitBounds(group.getBounds(), { padding: [48, 48], maxZoom: 19 });
        map.on('popupopen', (e) => UI.hydrate(e.popup.getElement()));
        status.remove();
        el.querySelector('.pmap-toggle').addEventListener('click', (e) => {
          const b = e.target.closest('[data-layer]');
          if (!b || b.getAttribute('data-layer') === current) return;
          map.removeLayer(tiles[current]);
          current = b.getAttribute('data-layer');
          tiles[current].addTo(map);
          el.querySelectorAll('.pmap-toggle button').forEach((x) => x.classList.toggle('on', x === b));
        });
      }).catch(() => {
        status.textContent = 'The map needs an internet connection. The photos keep their locations, so they’ll show here once you’re back online.';
      });
      return () => { gone = true; if (map) map.remove(); };
    },

    // One photo's spot, on its photo screen: a small satellite map with the pin where it was taken, a faint ring for how sure the
    // GPS was, and the site outline when one was drawn and the photo is on or near the site (then the map shows the whole site).
    // A photo with no position says why, when the camera knew. Returns a cleanup function, or null.
    spot(el, photo, job) {
      if (photo.latitude == null || photo.longitude == null) {
        el.innerHTML = '<div class="pspot-none">' + UI.icon.pin + '<div><b>No location recorded</b><small>' + U.esc(WHY[photo.gps_issue] || WHY.other) + '</small></div></div>';
        return null;
      }
      const at = [photo.latitude, photo.longitude], acc = photo.gps_accuracy_m;
      el.innerHTML = '<div class="pspot"><div class="pspot-canvas"></div><div class="pspot-status">Loading the map…</div></div>' +
        '<p class="pspot-meta">' + at[0].toFixed(6) + ', ' + at[1].toFixed(6) + (acc ? ' · within ' + Math.round(acc) + ' m' : '') +
          (photo.gps_delay_s ? ' · found ' + photo.gps_delay_s + ' s after the photo' : '') + '</p>';
      const status = el.querySelector('.pspot-status');
      let map = null, gone = false;
      load().then((LF) => {
        if (gone || !el.isConnected) return;
        map = LF.map(el.querySelector('.pspot-canvas'), { zoomControl: false, maxZoom: 21, scrollWheelZoom: false, center: at, zoom: 19 });
        LF.control.zoom({ position: 'topright' }).addTo(map);
        LF.tileLayer(LAYERS.satellite.url, { attribution: LAYERS.satellite.attr, maxNativeZoom: 19, maxZoom: 21 }).addTo(map);
        const outline = Array.isArray(job.site_boundary) && job.site_boundary.length >= 3 && L.siteMap.near(job, at[0], at[1]) ? job.site_boundary : null;
        if (outline) LF.polygon(outline, { color: '#fff', weight: 2, fillColor: '#1F68DB', fillOpacity: 0.2, interactive: false }).addTo(map);
        if (acc > 3) LF.circle(at, { radius: acc, color: '#fff', weight: 1.5, opacity: 0.9, fillColor: '#fff', fillOpacity: 0.16, interactive: false }).addTo(map);
        LF.marker(at, { icon: pin(LF), interactive: false, keyboard: false }).addTo(map);
        const ring = LF.latLng(at).toBounds(Math.max(50, (acc || 0) * 2.6)); // metres across: the pin with room round it, or the whole ring
        map.fitBounds(outline ? LF.latLngBounds(outline).extend(ring) : ring, { padding: [22, 22], maxZoom: 19 });
        status.remove();
      }).catch(() => {
        status.textContent = 'The map needs an internet connection. The location is saved with the photo.';
      });
      return () => { gone = true; if (map) map.remove(); };
    },
  };
  // why a photo has no position (gps_issue, kept by the camera)
  const WHY = {
    denied: 'Location was blocked for Lapis when this was taken. On the iPad: Settings › Privacy & Security › Location Services › Safari Websites › While Using the App.',
    unavailable: 'The device couldn’t work out where it was (no GPS, mobile or Wi-Fi signal to go on).',
    waiting: 'The device was still finding its position when this was taken, and didn’t find it within a minute.',
    unsupported: 'The device that took it doesn’t give its location to Lapis.',
    library: 'Added from the photo library, and the photo had no location in it.',
    other: 'The device didn’t give Lapis a position for this one.',
  };
  // the same, for a device's photos together (Colour by device, in the map's key)
  const WHY_KEY = {
    denied: 'Location was blocked for Lapis on that iPad. On it: Settings › Privacy & Security › Location Services › Safari Websites › While Using the App.',
    unavailable: 'The iPad couldn’t work out where it was (no GPS, mobile or Wi-Fi signal).',
    waiting: 'The iPad was still finding its position, and didn’t get it within a minute.',
    unsupported: 'That device doesn’t give its location to Lapis.',
    library: 'Added from the photo library, with no location in them.',
    other: 'The iPad didn’t give Lapis a position for them.',
  };

  // ---------- the site box: a small satellite map of a project's site (New project, and a project's Details) ----------
  // Once the site address is typed in, the box finds it and drops a pin there (drag the pin if it's a little off). Draw site outlines
  // the site: tap round its edge and tap the first point (or Done) to close it; the corners can be dragged afterwards. Under the map:
  // how far the site is from the office by road and about how long the drive takes.
  // Address lookup: OpenStreetMap's Nominatim, once the address is finished (never per keystroke, at most one a second, per its rules).
  // Road distance and time: the public OSRM demo server, which knows roads and speed limits but not traffic.
  // Both are free services for the demo; switch to a paid one with traffic (e.g. Google) before the team relies on the times.
  const OFFICE = { name: '39 Delhi Road', lat: -33.799785, lng: 151.14338 }; // Astrea, 39 Delhi Road, North Ryde
  let lastLookup = 0;
  const lookup = async (q) => {
    const wait = lastLookup + 1100 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastLookup = Date.now();
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=au&q=' + encodeURIComponent(q));
    if (!r.ok) throw new Error('lookup ' + r.status);
    const hit = (await r.json())[0];
    return hit ? { lat: +hit.lat, lng: +hit.lon } : null;
  };
  // "Suite 6.01, Level 6, Triniti Two, Triniti Business Park 39 Delhi Road North Ryde" -> "39 Delhi Road".
  // The last "number, name, street type" in the text; a unit like 3/12 keeps only the street number. '' if there isn't one.
  const TYPES = 'Road|Rd|Street|St|Avenue|Ave|Av|Drive|Dr|Lane|Ln|Place|Pl|Court|Ct|Crescent|Cres|Cr|Parade|Pde|Highway|Hwy|Boulevard|Boulevarde|Blvd|' +
    'Terrace|Tce|Way|Close|Cl|Circuit|Cct|Grove|Gr|Square|Sq|Esplanade|Esp|Rise|Row|Mews|Walk|Loop|Link|Promenade|Parkway|Pkwy|Mall|Quay|Glen|Vale|' +
    'View|Crest|Ridge|Point|Outlook|Gardens|Gdns|Arcade|Broadway|Circle|Concourse|Corso|Track|Trail|Green|Heights|Hts|Strand|Avenue';
  const STREET = new RegExp('(?:^|[\\s,])(?:\\d+[a-z]?\\s*\\/\\s*)?(\\d+[a-z]?(?:\\s*[-–]\\s*\\d+[a-z]?)?)\\s+((?:[A-Za-z\'’.-]+\\s+){1,3}?)(' + TYPES + ')\\b\\.?', 'gi');
  const streetPart = (a) => {
    let m, last = null;
    STREET.lastIndex = 0;
    while ((m = STREET.exec(a))) last = m;
    return last ? (last[1] + ' ' + last[2] + last[3]).replace(/\s+/g, ' ').trim() : '';
  };
  const trips = new Map(); // drives already worked out, by site position
  const drive = (lat, lng) => {
    const key = lat.toFixed(5) + ',' + lng.toFixed(5);
    if (!trips.has(key)) {
      trips.set(key, fetch('https://router.project-osrm.org/route/v1/driving/' + OFFICE.lng + ',' + OFFICE.lat + ';' + lng + ',' + lat + '?overview=false')
        .then((r) => r.json())
        .then((j) => { if (j.code !== 'Ok' || !j.routes || !j.routes[0]) throw new Error('route'); return { km: j.routes[0].distance / 1000, min: j.routes[0].duration / 60 }; })
        .catch((e) => { trips.delete(key); throw e; }));
    }
    return trips.get(key);
  };
  const rad = Math.PI / 180;
  const straight = (a, b) => { // km between two [lat, lng] points
    const dLat = (b[0] - a[0]) * rad, dLng = (b[1] - a[1]) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  };
  const middle = (pts) => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
  const area = (pts) => { // square metres inside an outline (flat-earth maths, fine at the size of a site)
    const lat0 = middle(pts)[0] * rad, k = 6371008 * rad;
    const xy = pts.map((p) => [p[1] * k * Math.cos(lat0), p[0] * k]);
    let s = 0;
    xy.forEach((p, i) => { const q = xy[(i + 1) % xy.length]; s += p[0] * q[1] - q[0] * p[1]; });
    return Math.abs(s / 2);
  };
  const round6 = (n) => Math.round(n * 1e6) / 1e6;
  const fmtKm = (km) => (km < 10 ? km.toFixed(1) : String(Math.round(km))) + ' km';
  const fmtMin = (m) => { m = Math.max(1, Math.round(m)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : ''); };
  const NOTES = {
    street: 'Couldn’t find the house number, so the pin is on the street. Drag it onto the site.',
    photos: 'Placed where this project’s photos were taken. Drag the pin if it’s off.',
    suburb: 'Couldn’t find the street, so the pin is in the middle of the suburb. Drag it onto the site.',
  };

  L.siteMap = {
    // job: the project (or the New project draft); its latitude, longitude, site_boundary, travel_km, travel_min, site_query and site_approx are used.
    // o.editable: can move the pin and draw. o.near: [lat, lng] to fall back on (where the photos were taken). o.onChange(fields): after any change.
    // Returns { locate(parts), destroy() }; locate takes { address, suburb, state, postcode } once the address has been typed.
    mount(el, job, o) {
      o = o || {};
      const site = {
        lat: job.latitude != null ? job.latitude : null, lng: job.longitude != null ? job.longitude : null,
        boundary: Array.isArray(job.site_boundary) && job.site_boundary.length >= 3 ? job.site_boundary.map((p) => p.slice()) : null,
        km: job.travel_km != null ? job.travel_km : null, min: job.travel_min != null ? job.travel_min : null,
        query: job.site_approx === 'suburb' ? '' : (job.site_query || ''), approx: job.site_approx || '', // a suburb-middle pin gets looked up again
      };
      el.innerHTML = '<div class="smap"><div class="smap-box"><div class="smap-canvas"></div>' +
          (o.editable ? '<div class="smap-tools" hidden>' +
            '<button type="button" class="smap-btn" data-draw>' + UI.icon.shape + '<span>Draw site</span></button>' +
            '<button type="button" class="smap-btn" data-edit hidden>' + UI.icon.edit + '<span>Edit site</span></button>' +
            '<button type="button" class="smap-btn" data-clear hidden>' + UI.icon.trash + '<span>Clear</span></button>' +
            '<button type="button" class="smap-btn go" data-done hidden>' + UI.icon.check + '<span>Done</span></button>' +
            '<button type="button" class="smap-btn" data-cancel hidden>' + UI.icon.close + '<span>Cancel</span></button></div>' : '') +
          '<div class="smap-tip" hidden></div>' +
          '<button type="button" class="smap-full" data-full hidden aria-label="Full screen" title="Full screen">' + UI.icon.expand + '</button>' +
          '<div class="smap-full-trip" hidden></div><div class="smap-status"></div></div>' +
        '<div class="smap-trip" aria-live="polite"></div><p class="smap-note small" hidden></p></div>';
      const box = el.querySelector('.smap-box'), statusEl = el.querySelector('.smap-status'), tip = el.querySelector('.smap-tip');
      const tripEl = el.querySelector('.smap-trip'), noteEl = el.querySelector('.smap-note'), tools = el.querySelector('.smap-tools');
      const fullBtn = el.querySelector('[data-full]'), fullTrip = el.querySelector('.smap-full-trip');
      const btn = (k) => (tools ? tools.querySelector('[data-' + k + ']') : null);
      let LF = null, map = null, pinM = null, shapes = null, guide = null, gone = false, findSeq = 0, tripSeq = 0;
      // drawing: placing the points; editing: the outline is closed and its corners can be dragged until Done
      let drawing = false, editing = false, draft = [], full = false, spot = null, framePending = false;
      // the box can be hidden and shown again (wizard steps), or go full screen; a box that had no size when the map started is framed once it has one
      const ro = new ResizeObserver(() => { if (!map) return; map.invalidateSize(); if (framePending) frame(); });
      ro.observe(box);

      // full screen: the box moves to the end of the page (so nothing on the page can trap it) and fills the window; it goes back where it was after
      const setFull = (on) => {
        if (on === full || (on && !map)) return;
        full = on;
        if (on) { spot = document.createComment('site map'); box.before(spot); document.body.appendChild(box); }
        else if (spot) { spot.replaceWith(box); spot = null; }
        box.classList.toggle('full', on);
        document.documentElement.classList.toggle('smap-open', on);
        fullBtn.innerHTML = on ? UI.icon.shrink + '<span>Close full screen</span>' : UI.icon.expand;
        fullBtn.setAttribute('aria-label', on ? 'Close full screen' : 'Full screen');
        fullBtn.title = on ? 'Close full screen (Esc)' : 'Full screen';
        if (map) map.invalidateSize();
        if (!gone) fullBtn.focus({ preventScroll: true });
      };
      fullBtn.onclick = () => setFull(!full);
      // Esc: stops drawing first, then leaves full screen
      const onKey = (e) => {
        if (e.key !== 'Escape' || gone) return;
        if (drawing && tools) { btn('cancel').click(); return; }
        if (full) setFull(false);
      };
      document.addEventListener('keydown', onKey);

      const status = (msg) => {
        statusEl.textContent = msg || ''; statusEl.hidden = !msg;
        if (msg) { fullBtn.hidden = true; if (full) setFull(false); }
      };
      const emit = () => {
        if (!o.onChange) return;
        o.onChange({
          latitude: site.lat, longitude: site.lng, site_boundary: site.boundary, site_query: site.query, site_approx: site.approx || null,
          travel_km: site.km != null ? Math.round(site.km * 10) / 10 : null, travel_min: site.min != null ? Math.round(site.min) : null,
        });
      };
      const showNote = () => { const t = NOTES[site.approx] || ''; noteEl.textContent = t; noteEl.hidden = !t || !o.editable; };
      const showTrip = (straightKm) => {
        if (site.lat == null) { tripEl.innerHTML = fullTrip.innerHTML = ''; fullTrip.hidden = true; return; }
        fullTrip.hidden = false;
        tripEl.innerHTML = fullTrip.innerHTML = UI.icon.car + '<span>' + (site.km != null
          ? '<b>' + fmtKm(site.km) + '</b> from ' + OFFICE.name + ' · about <b>' + fmtMin(site.min) + '</b> drive <span class="smap-nt">(without traffic)</span>'
          : straightKm != null ? '<b>' + fmtKm(straightKm) + '</b> from ' + OFFICE.name + ' in a straight line <span class="smap-nt">(couldn’t get the road route)</span>'
            : 'Working out the drive from ' + OFFICE.name + '…') + '</span>';
      };
      const trip = async () => {
        const mine = ++tripSeq;
        if (site.lat == null) { site.km = site.min = null; showTrip(); return; }
        site.km = site.min = null; showTrip();
        try {
          const r = await drive(site.lat, site.lng);
          if (mine !== tripSeq || gone) return;
          site.km = r.km; site.min = r.min; showTrip();
        } catch (e) {
          if (mine !== tripSeq || gone) return;
          showTrip(straight([OFFICE.lat, OFFICE.lng], [site.lat, site.lng]));
        }
        emit();
      };

      // the outline: while drawing, a dashed line through the points so far (the first point is green: tap it to close the shape);
      // once closed, a filled shape whose white corner dots can be dragged until Done
      const handle = (p, i) => {
        const m = LF.marker(p, { icon: LF.divIcon({ className: 'smap-handle' + (drawing && i === 0 ? ' first' : ''), iconSize: drawing && i === 0 ? [16, 16] : [13, 13] }),
          draggable: o.editable && !drawing, keyboard: false, zIndexOffset: 500 });
        if (drawing && i === 0) m.on('click', () => finish(false));
        if (!drawing) {
          m.on('drag', (e) => { const ll = e.target.getLatLng(); site.boundary[i] = [round6(ll.lat), round6(ll.lng)]; drawShape(true); });
          m.on('dragend', () => { showArea(); emit(); });
        }
        return m;
      };
      let poly = null;
      const drawShape = (justPoly) => {
        if (!map) return;
        const pts = drawing ? draft : site.boundary;
        if (justPoly && poly) { poly.setLatLngs(pts); return; }
        shapes.clearLayers(); poly = null;
        if (!pts || !pts.length) return;
        if (drawing) { if (pts.length > 1) LF.polyline(pts, { color: '#fff', weight: 2.5, dashArray: '6 6', interactive: false }).addTo(shapes); }
        else poly = LF.polygon(pts, { color: '#fff', weight: 2.5, fillColor: '#1F68DB', fillOpacity: 0.35, interactive: false }).addTo(shapes);
        if (o.editable && (drawing || editing)) pts.forEach((p, i) => handle(p, i).addTo(shapes));
      };
      const showArea = () => {
        if (drawing) { tip.textContent = draft.length < 3 ? 'Tap round the edge of the site' : 'Tap the green point or Done to finish'; tip.hidden = false; return; }
        tip.hidden = !site.boundary;
        if (site.boundary) tip.textContent = (editing ? 'Drag the corners to adjust · ' : 'Site outlined · ') + Math.round(area(site.boundary)).toLocaleString('en-AU') + ' m²';
      };
      // no outline: Draw site · drawing: Done, Cancel · closed and adjustable: Done, Redraw, Clear · done: Edit site
      const setTools = () => {
        if (!site.boundary) editing = false;
        if (!tools) return;
        tools.hidden = !map;
        btn('draw').hidden = drawing || (site.boundary && !editing); btn('draw').querySelector('span').textContent = site.boundary ? 'Redraw' : 'Draw site';
        btn('edit').hidden = drawing || editing || !site.boundary;
        btn('clear').hidden = !editing;
        btn('done').hidden = !drawing && !editing; btn('done').disabled = drawing && draft.length < 3;
        btn('cancel').hidden = !drawing;
        box.classList.toggle('drawing', drawing);
      };
      const refresh = () => { drawShape(); showArea(); setTools(); };
      const startDraw = () => { drawing = true; editing = false; draft = []; map.doubleClickZoom.disable(); refresh(); };
      const stopDraw = () => { drawing = false; draft = []; if (guide) guide.setLatLngs([]); setTimeout(() => { if (map) map.doubleClickZoom.enable(); }, 300); };
      // lock: Done was pressed, so the outline is finished; otherwise (the green point) the corners stay adjustable until Done
      const finish = (lock) => {
        if (draft.length < 3) return;
        site.boundary = draft.map((p) => [round6(p[0]), round6(p[1])]);
        stopDraw(); editing = !lock; refresh();
        if (site.lat == null) { const c = middle(site.boundary); site.lat = round6(c[0]); site.lng = round6(c[1]); placePin(); site.approx = ''; showNote(); trip(); return; }
        emit();
      };
      const placePin = () => {
        if (!map) return;
        if (site.lat == null) { if (pinM) { pinM.remove(); pinM = null; } return; }
        if (!pinM) {
          pinM = LF.marker([site.lat, site.lng], { icon: pin(LF), draggable: !!o.editable, keyboard: false, title: 'The site' }).addTo(map);
          pinM.on('dragend', () => { const ll = pinM.getLatLng(); site.lat = round6(ll.lat); site.lng = round6(ll.lng); site.approx = ''; showNote(); trip(); });
        } else pinM.setLatLng([site.lat, site.lng]);
      };
      const frame = () => {
        if (!map) return;
        const size = map.getSize();
        framePending = !size.x || !size.y; // fitting an outline into a box with no size fails (Leaflet works out an impossible zoom)
        if (framePending) return;
        if (site.boundary) map.fitBounds(LF.latLngBounds(site.boundary).extend([site.lat, site.lng]), { padding: [28, 28], maxZoom: 20 });
        else if (site.lat != null) map.setView([site.lat, site.lng], site.approx === 'suburb' ? 15 : 19);
      };
      // the map itself loads the first time there's a site to show
      const show = () => (map ? Promise.resolve() : load().then((lf) => {
        if (gone) return;
        LF = lf;
        // it starts with a view straight away: shapes added to a map with no view yet break Leaflet (a saved outline then wouldn't show)
        map = LF.map(el.querySelector('.smap-canvas'), { zoomControl: false, scrollWheelZoom: true, maxZoom: 21, attributionControl: true,
          center: site.lat != null ? [site.lat, site.lng] : [OFFICE.lat, OFFICE.lng], zoom: 18 });
        LF.control.zoom({ position: 'topright' }).addTo(map);
        LF.tileLayer(LAYERS.satellite.url, { attribution: LAYERS.satellite.attr, maxNativeZoom: 19, maxZoom: 21 }).addTo(map);
        shapes = LF.layerGroup().addTo(map);
        guide = LF.polyline([], { color: '#fff', weight: 1.5, dashArray: '3 5', opacity: 0.85, interactive: false }).addTo(map);
        map.on('click', (e) => { if (!drawing) return; draft.push([e.latlng.lat, e.latlng.lng]); drawShape(); showArea(); setTools(); });
        map.on('mousemove', (e) => { if (drawing && draft.length) guide.setLatLngs([draft[draft.length - 1], e.latlng]); });
        if (tools) {
          btn('draw').onclick = startDraw;
          btn('edit').onclick = () => { editing = true; refresh(); };
          btn('done').onclick = () => { if (drawing) finish(true); else { editing = false; refresh(); } };
          btn('cancel').onclick = () => { stopDraw(); refresh(); };
          btn('clear').onclick = () => { site.boundary = null; refresh(); emit(); };
        }
      })).then(() => { if (gone || !map) return; status(''); fullBtn.hidden = false; placePin(); drawShape(); frame(); showArea(); setTools(); })
        .catch((e) => { console.warn('Site map', e); status('The map needs an internet connection. The site address is saved, so it’ll show here once you’re back online.'); });

      // find the address: the full address, then the street without its number, then where the photos were taken, then the suburb
      const locate = async (parts) => {
        const clean = (s) => String(s || '').trim();
        const a = clean(parts.address), sub = clean(parts.suburb), stPc = [clean(parts.state), clean(parts.postcode)].filter(Boolean).join(' ');
        const q = [a, sub, stPc].filter(Boolean).join(', ');
        if (q === site.query) return; // already looked up (found or not); a failed connection clears site.query so it's tried again
        const mine = ++findSeq;
        if (drawing) stopDraw();
        // wait for the suburb or postcode too: a street on its own matches streets of that name all over Australia
        if (!a || !(sub || clean(parts.postcode))) {
          const had = site.lat != null || site.boundary;
          site.query = ''; site.lat = site.lng = site.km = site.min = null; site.boundary = null; site.approx = '';
          showNote(); placePin(); drawShape(); showArea(); setTools(); showTrip(); tip.hidden = true;
          status(!o.editable ? 'No site address yet.' : a ? 'Add the suburb and the site shows up here.' : 'Type the site address and the site shows up here.');
          if (had) emit();
          return;
        }
        site.query = q;
        status('Finding the site…');
        try {
          let hit = await lookup(q + ', Australia'), approx = '';
          // the street part on its own ("39 Delhi Road"), without a suite, level, building name or anything after it
          const core = streetPart(a);
          if (!hit && core && core !== a && mine === findSeq) hit = await lookup([core, sub, stPc].filter(Boolean).join(', ') + ', Australia');
          const street = (core || a).replace(/^\s*(lot\s+)?[\d][\w\/-]*\s*,?\s+/i, '');
          if (!hit && street && street !== a && mine === findSeq) { hit = await lookup([street, sub, stPc].filter(Boolean).join(', ') + ', Australia'); approx = hit ? 'street' : ''; }
          if (!hit && o.near) { hit = { lat: o.near[0], lng: o.near[1] }; approx = 'photos'; }
          if (!hit && (sub || stPc) && mine === findSeq) { hit = await lookup([sub, stPc].filter(Boolean).join(' ') + ', Australia'); approx = hit ? 'suburb' : ''; }
          if (mine !== findSeq || gone) return;
          if (!hit) {
            site.lat = site.lng = null; site.approx = ''; showNote(); placePin(); trip();
            status('Couldn’t find that address on the map. Check the street, suburb and postcode.');
            emit(); return;
          }
          // a new address somewhere else: an outline drawn for the old one no longer fits
          if (site.boundary && straight(middle(site.boundary), [hit.lat, hit.lng]) > 0.25) site.boundary = null;
          site.lat = round6(hit.lat); site.lng = round6(hit.lng); site.approx = approx;
          showNote();
          await show();
          trip();
        } catch (e) {
          if (mine !== findSeq) return;
          site.query = ''; // try again next time
          status('Couldn’t look up the address. The map needs an internet connection.');
        }
      };

      if (site.lat != null) { show(); showNote(); if (site.km != null) showTrip(); else trip(); }
      else status(o.editable ? 'Type the site address and the site shows up here.' : 'No site location yet.');

      return {
        locate,
        destroy() {
          gone = true;
          if (full) setFull(false); // puts the box back in the old screen, so it leaves with it
          ro.disconnect(); document.removeEventListener('keydown', onKey);
          document.documentElement.classList.remove('smap-open');
          if (map) map.remove();
        },
      };
    },
  };

  // ---------- the site plan for the report: a fixed aerial picture of the site ----------
  // The satellite pictures are stitched onto a canvas (twice the printed size, so it prints sharply). On top: the outline drawn
  // in the site box (or a ring on the address, if no outline was drawn), a north arrow, a scale bar and the imagery credit.
  // Resolves to a JPEG data URL, or null when there's no site location or the pictures can't load (offline).
  const worldPx = (lat, lng, z) => { // Web Mercator, in pixels at zoom z
    const n = 256 * 2 ** z, s = Math.sin(lat * rad);
    return [n * (lng + 180) / 360, n * (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI))];
  };
  const tileImg = (z, x, y) => new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous'; // the imagery server allows this, so the canvas can be saved as a picture
    img.onload = () => resolve(img); img.onerror = () => resolve(null);
    img.src = LAYERS.satellite.url.replace('{z}', z).replace('{y}', y).replace('{x}', x);
  });
  // is a position close enough to the site (within 250 m) to show on its site plan? Leaves out photos with a wild GPS fix
  L.siteMap.near = (job, lat, lng) => {
    if (lat == null || lng == null || job.latitude == null || job.longitude == null) return false;
    const dy = (lat - job.latitude) * 110540, dx = (lng - job.longitude) * 111320 * Math.cos(job.latitude * Math.PI / 180);
    return Math.hypot(dx, dy) <= 250;
  };

  // pins (optional): [{ n, lat, lng }] numbered markers, such as where each photo was taken
  // o.mini: a small map (beside an item in the report): no north arrow or scale bar
  L.siteMap.image = async (job, w, h, pins, o) => {
    if (job.latitude == null || job.longitude == null) return null;
    const R = 2, W = w * R, H = h * R;
    const outline = Array.isArray(job.site_boundary) && job.site_boundary.length >= 3 ? job.site_boundary : null;
    pins = (pins || []).filter((p) => L.siteMap.near(job, p.lat, p.lng));
    // frame: the outline (and any pins) fill about half the picture, so the neighbouring properties show around it; a pin alone shows about 200 m across
    const pts0 = (outline || [[job.latitude, job.longitude]]).concat(pins.map((p) => [p.lat, p.lng])).map((p) => worldPx(p[0], p[1], 0));
    const xs = pts0.map((p) => p[0]), ys = pts0.map((p) => p[1]);
    const cx0 = (Math.min(...xs) + Math.max(...xs)) / 2, cy0 = (Math.min(...ys) + Math.max(...ys)) / 2;
    const zf = outline || pins.length
      ? Math.max(15, Math.min(outline ? 20 : 19.5, Math.log2(Math.min(W * 0.5 / Math.max(Math.max(...xs) - Math.min(...xs), 1e-9), H * 0.5 / Math.max(Math.max(...ys) - Math.min(...ys), 1e-9)))))
      : 19.5;
    const z = Math.min(19, Math.floor(zf)), s = 2 ** (zf - z); // the imagery stops at zoom 19; past that its pictures are enlarged
    const ox = cx0 * 2 ** z - W / (2 * s), oy = cy0 * 2 ** z - H / (2 * s);
    const at = (lat, lng) => { const p = worldPx(lat, lng, z); return [(p[0] - ox) * s, (p[1] - oy) * s]; };

    const jobs = [];
    for (let tx = Math.floor(ox / 256); tx <= Math.floor((ox + W / s) / 256); tx++) {
      for (let ty = Math.floor(oy / 256); ty <= Math.floor((oy + H / s) / 256); ty++) jobs.push(tileImg(z, tx, ty).then((img) => ({ img, tx, ty })));
    }
    const tiles = await Promise.all(jobs);
    if (!tiles.some((t) => t.img)) return null;

    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#C9D7EA'; g.fillRect(0, 0, W, H);
    tiles.forEach((t) => { // whole pixels with a pixel of overlap, so no hairline seams between pictures
      if (!t.img) return;
      const x = Math.floor((t.tx * 256 - ox) * s), y = Math.floor((t.ty * 256 - oy) * s), size = Math.ceil(256 * s) + 1;
      g.drawImage(t.img, x, y, size, size);
    });

    // drawn the way a site plan in a report is marked up: the site in a plain red line, black-and-white north arrow and scale bar
    const RED = '#E0261B', INK = '#1D2741';
    if (outline) {
      g.beginPath();
      outline.forEach((p, i) => { const q = at(p[0], p[1]); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); });
      g.closePath();
      g.lineJoin = 'miter'; g.strokeStyle = RED; g.lineWidth = 2.5 * R; g.stroke();
    } else { // no outline drawn: a red ring on the site address
      const q = at(job.latitude, job.longitude);
      g.strokeStyle = RED; g.lineWidth = 2.5 * R; g.beginPath(); g.arc(q[0], q[1], 9 * R, 0, Math.PI * 2); g.stroke();
      g.fillStyle = RED; g.beginPath(); g.arc(q[0], q[1], 2.5 * R, 0, Math.PI * 2); g.fill();
    }

    const font = getComputedStyle(document.body).fontFamily;
    if (pins.length) {
      // photos taken within a few metres of each other share one marker, labelled like "3–5, 9"
      const groups = [];
      pins.forEach((p) => {
        const q = at(p.lat, p.lng);
        const hit = groups.find((gr) => Math.hypot(gr.x - q[0], gr.y - q[1]) < 24 * R);
        if (hit) hit.ns.push(p.n); else groups.push({ x: q[0], y: q[1], ns: [p.n] });
      });
      const label = (ns) => {
        ns = [...new Set(ns)].sort((a, b) => a - b); // item numbers repeat (several photos of one item): each once
        const out = [];
        for (let i = 0; i < ns.length; i++) {
          let j = i; while (j + 1 < ns.length && ns[j + 1] === ns[j] + 1) j++;
          out.push(j > i ? ns[i] + (j > i + 1 ? '–' : ', ') + ns[j] : String(ns[i])); i = j;
        }
        return out.join(', ');
      };
      // the same numbered pins as the floor plan in the report: blue, white number, a small point down to the spot
      g.font = '500 ' + 10 * R + 'px ' + font; g.textAlign = 'center'; g.textBaseline = 'middle';
      groups.forEach((gr) => {
        const t = label(gr.ns), tw = Math.max(18 * R, g.measureText(t).width + 10 * R), th = 18 * R;
        const x = gr.x - tw / 2, y = gr.y - th - 6 * R;
        g.fillStyle = '#1F68DB'; g.beginPath(); g.roundRect(x, y, tw, th, th / 2); g.fill();
        g.beginPath(); g.moveTo(gr.x - 4 * R, y + th - 1); g.lineTo(gr.x, y + th + 5 * R); g.lineTo(gr.x + 4 * R, y + th - 1); g.closePath(); g.fill();
        g.fillStyle = '#fff'; g.fillText(t, gr.x, y + th / 2 + 0.5 * R);
      });
      g.textBaseline = 'alphabetic';
    }
    const box = (x, y, bw, bh) => { // white, square, with a thin outline
      g.fillStyle = '#fff'; g.fillRect(x, y, bw, bh);
      g.strokeStyle = INK; g.lineWidth = R; g.strokeRect(x + R / 2, y + R / 2, bw - R, bh - R);
    };
    if (!(o && o.mini)) {
      // north arrow, top right (the pictures are always north-up): an arrowhead, half black and half white, under an N
      const nw = 34 * R, nh = 48 * R, nx = W - 14 * R - nw, ny = 14 * R, ncx = nx + nw / 2;
      box(nx, ny, nw, nh);
      g.font = '600 ' + 11 * R + 'px ' + font; g.textAlign = 'center'; g.fillStyle = INK;
      g.fillText('N', ncx, ny + 15 * R);
      const tipY = ny + 20 * R, baseY = ny + 41 * R, notchY = ny + 35 * R, hw = 7 * R;
      g.beginPath(); g.moveTo(ncx, tipY); g.lineTo(ncx - hw, baseY); g.lineTo(ncx, notchY); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(ncx, tipY); g.lineTo(ncx + hw, baseY); g.lineTo(ncx, notchY); g.lineTo(ncx - hw, baseY); g.closePath();
      g.lineJoin = 'miter'; g.lineWidth = R; g.strokeStyle = INK; g.stroke();
      // scale bar, bottom left: a round length about 100 to 140 px long on the page, in four alternating black and white parts
      const mPerPx = (Math.cos(job.latitude * rad) * 40075016.7 / (256 * 2 ** z)) / s * R;
      const len = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].filter((m) => m / mPerPx <= 140).pop() || 5;
      const bw = len / mPerPx * R, sh = 32 * R, sx = 14 * R, sy = H - 14 * R - sh, b0 = sx + 18 * R, barY = sy + 19 * R, barH = 5 * R;
      box(sx, sy, bw + 36 * R, sh);
      for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#fff' : INK; g.fillRect(b0 + bw * i / 4, barY, bw / 4, barH); }
      g.strokeStyle = INK; g.lineWidth = R; g.strokeRect(b0, barY, bw, barH);
      g.font = '500 ' + 9.5 * R + 'px ' + font; g.fillStyle = INK; g.textAlign = 'center';
      g.fillText('0', b0, sy + 14 * R); g.fillText(String(len / 2), b0 + bw / 2, sy + 14 * R); g.fillText(len + ' m', b0 + bw, sy + 14 * R);
    }
    // imagery credit, bottom right
    g.font = 8.5 * R + 'px ' + font; g.textAlign = 'right';
    const credit = LAYERS.satellite.attr, cw = g.measureText(credit).width + 12 * R;
    g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(W - cw, H - 15 * R, cw, 15 * R);
    g.fillStyle = '#3D4B60'; g.fillText(credit, W - 6 * R, H - 4.5 * R);
    try { return c.toDataURL('image/jpeg', 0.88); } catch (e) { return null; }
  };
})(window.Lapis);
