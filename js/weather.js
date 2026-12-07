/* Lapis: 7-day Sydney weather for the desktop top bar (free Open-Meteo forecast; no key, no personal data sent).
   Kept for an hour on this device so it isn't fetched on every click. Hidden quietly if there's no connection. */
(function (L) {
  'use strict';
  const U = L.U;
  const SRC = 'https://api.open-meteo.com/v1/forecast?latitude=-33.8688&longitude=151.2093' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Australia%2FSydney&forecast_days=7';
  const KEY = 'lapis.weather';
  const HOUR = 60 * 60 * 1000;

  // WMO weather codes -> a simple kind and a plain-English label
  function kind(c) {
    if (c === 0) return ['sun', 'Clear'];
    if (c === 1 || c === 2) return ['part', 'Partly cloudy'];
    if (c === 3) return ['cloud', 'Cloudy'];
    if (c === 45 || c === 48) return ['fog', 'Fog'];
    if (c >= 51 && c <= 57) return ['drizzle', 'Drizzle'];
    if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return ['rain', 'Rain'];
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ['snow', 'Snow'];
    if (c >= 95) return ['storm', 'Storms'];
    return ['cloud', 'Cloudy'];
  }

  const CLOUD = '<path class="c" d="M7.2 18.2h9.9a3.9 3.9 0 0 0 .4-7.8 5.4 5.4 0 0 0-10.5 1.3 3.3 3.3 0 0 0 .2 6.5z"/>';
  const CLOUD_UP = '<path class="c" d="M7.2 15.4h9.9a3.9 3.9 0 0 0 .4-7.8 5.4 5.4 0 0 0-10.5 1.3 3.3 3.3 0 0 0 .2 6.5z"/>';
  const ICONS = {
    sun: '<circle class="s" cx="12" cy="12" r="4"/><path class="s" d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4"/>',
    part: '<circle class="s" cx="8.6" cy="8.4" r="2.9"/><path class="s" d="M8.6 2.6v1.3M3 8.4h1.3M4.6 4.4l.9.9M12.6 4.4l-.9.9"/>' +
      '<path class="c" d="M9.6 19.6h7.7a3.3 3.3 0 0 0 .3-6.6 4.6 4.6 0 0 0-8.9 1.2 2.7 2.7 0 0 0 .9 5.4z"/>',
    cloud: CLOUD,
    fog: '<path class="c" d="M4 9h16M6 13h12M4 17h16"/>',
    drizzle: CLOUD_UP + '<path class="r" d="M9 19v.6M12.5 19v.6M16 19v.6"/>',
    rain: CLOUD_UP + '<path class="r" d="M9 18.4l-.9 2.4M12.6 18.4l-.9 2.4M16.2 18.4l-.9 2.4"/>',
    snow: CLOUD_UP + '<path class="r" d="M9 19.6h.01M12.5 19.6h.01M16 19.6h.01"/>',
    storm: CLOUD_UP + '<path class="s" d="M12.8 15.6l-2 3.2h3l-2 3.2"/>',
  };
  const icon = (k) => '<svg class="wx-ic" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[k] || CLOUD) + '</svg>';

  function cached() {
    try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && v.daily ? v : null; } catch (e) { return null; }
  }
  async function load() {
    const c = cached();
    if (c && Date.now() - c.at < HOUR) return c;
    try {
      const r = await fetch(SRC, { cache: 'no-store' });
      if (!r.ok) throw new Error('weather ' + r.status);
      const j = await r.json();
      const v = { at: Date.now(), daily: j.daily };
      try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* storage full or blocked: fine */ }
      return v;
    } catch (e) { return c; } // offline: last known forecast, if any
  }

  function html(v) {
    const d = v.daily;
    return '<div class="wx-days">' + d.time.map((t, i) => {
      const [k, label] = kind(d.weather_code[i]);
      const dt = new Date(t + 'T12:00:00');
      const day = i === 0 ? 'Today' : dt.toLocaleDateString('en-AU', { weekday: 'short' });
      const hi = Math.round(d.temperature_2m_max[i]), lo = Math.round(d.temperature_2m_min[i]);
      const rain = d.precipitation_probability_max ? d.precipitation_probability_max[i] : null;
      const tip = dt.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' }) + ': ' + label + ', ' + hi + '° / ' + lo + '°' + (rain != null ? ', ' + rain + '% chance of rain' : '');
      return '<div class="wx-day' + (i === 0 ? ' today' : '') + '" title="' + U.esc(tip) + '"><span class="wx-d">' + day + '</span>' + icon(k) +
        '<b>' + hi + '°</b><small>' + lo + '°</small></div>';
    }).join('') + '</div><div class="wx-src">Source: Open-Meteo · Sydney</div>';
  }

  let timer = null;
  async function mount(el) {
    if (!el) return;
    const v = await load();
    if (!el.isConnected) return;
    if (v) { el.innerHTML = html(v); el.hidden = false; } else { el.hidden = true; }
    clearTimeout(timer);
    timer = setTimeout(() => mount(el), HOUR);
  }

  // ---------- weather at a site during an inspection (for the report) ----------
  // Hourly Open-Meteo records for the site: the day before (for recent rain) and the inspection day. Recent dates come from the
  // forecast service, older ones from its archive. Only the site position and dates are sent. Kept on this device once the day is over.
  const isoDay = (d) => d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  async function hourly(lat, lng, day) {
    const prev = isoDay(new Date(Date.parse(day + 'T00:00:00Z') - 864e5));
    const key = 'lapis.wx.' + lat.toFixed(3) + ',' + lng.toFixed(3) + ',' + day;
    try { const c = JSON.parse(localStorage.getItem(key) || 'null'); if (c) return c; } catch (e) { /* ignore */ }
    const q = '?latitude=' + lat.toFixed(4) + '&longitude=' + lng.toFixed(4) + '&hourly=temperature_2m,weather_code,precipitation&timezone=auto&start_date=' + prev + '&end_date=' + day;
    let data = null;
    for (const base of ['https://api.open-meteo.com/v1/forecast', 'https://archive-api.open-meteo.com/v1/archive']) {
      try {
        const r = await fetch(base + q);
        if (!r.ok) continue;
        const j = await r.json();
        if (j.hourly && j.hourly.time && j.hourly.weather_code.some((v) => v != null)) { data = j; break; }
      } catch (e) { /* offline or refused: try the next one */ }
    }
    if (!data) return null;
    const v = { offset: data.utc_offset_seconds || 0, h: data.hourly };
    if (day < U.todayISO()) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* storage full: fine */ } }
    return v;
  }

  // One line for the report, like "Partly cloudy, 21°C. No rain during the inspection or in the previous 24 hours."
  // from = first photo time, to = last photo time (ISO). Returns null when the weather can't be had (offline).
  async function atSite(lat, lng, from, to) {
    if (lat == null || lng == null || !from) return null;
    const probe = await hourly(lat, lng, isoDay(new Date(Date.parse(from) + 10 * 36e5))); // rough local day; corrected below
    if (!probe) return null;
    const local = (iso) => new Date(Date.parse(iso) + probe.offset * 1000); // site local time, read with getUTC*
    const day = isoDay(local(from));
    const w = day === probe.h.time[probe.h.time.length - 1].slice(0, 10) ? probe : await hourly(lat, lng, day);
    if (!w) return null;
    const hourKey = (iso) => { const d = local(iso); return isoDay(d) + 'T' + String(d.getUTCHours()).padStart(2, '0') + ':00'; };
    const i0 = w.h.time.indexOf(hourKey(from)), i1 = Math.max(i0, w.h.time.indexOf(hourKey(to || from)));
    if (i0 < 0) return null;
    const sum = (a, b) => w.h.precipitation.slice(Math.max(0, a), b + 1).reduce((s, v) => s + (v || 0), 0);
    const during = sum(i0, i1), before = sum(i0 - 24, i0 - 1);
    const temp = w.h.temperature_2m[i0], code = w.h.weather_code[i0];
    const mm = (v) => (v < 1 ? v.toFixed(1) : Math.round(v)) + ' mm';
    const wet = during >= 0.2 ? mm(during) + ' of rain recorded during the inspection' + (before >= 0.2 ? '; ' + mm(before) + ' in the previous 24 hours.' : '.')
      : before >= 0.2 ? 'No rain during the inspection; ' + mm(before) + ' recorded in the previous 24 hours.'
        : 'No rain during the inspection or in the previous 24 hours.';
    // the sky as a report would put it; a rain code with no rain measured reads as overcast, so the line doesn't contradict itself
    const [k, word] = kind(code);
    const sky = k === 'cloud' || (during < 0.2 && (k === 'drizzle' || k === 'rain' || k === 'storm')) ? 'Overcast' : word;
    return { label: sky, temp: temp != null ? Math.round(temp) : null, wet, text: sky + (temp != null ? ', ' + Math.round(temp) + '°C' : '') + '. ' + wet };
  }

  L.weather = { mount, atSite };
})(window.Lapis);
