/* Stillroom · store — a small localStorage layer and date helpers. */
(function () {
  'use strict';
  const NS = 'stillroom.';
  const memory = {}; // fallback when storage is blocked (private mode, file:// quirks)

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(NS + key);
      if (raw == null) return key in memory ? memory[key] : fallback;
      return JSON.parse(raw);
    } catch (e) {
      return key in memory ? memory[key] : fallback;
    }
  }
  function write(key, value) {
    memory[key] = value;
    try { localStorage.setItem(NS + key, JSON.stringify(value)); } catch (e) { /* ignore */ }
  }
  function remove(key) {
    delete memory[key];
    try { localStorage.removeItem(NS + key); } catch (e) { /* ignore */ }
  }

  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  function parseYMD(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
  function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }

  /** The most recent night already slept: keyed by the evening it began.
      After 05:00 that is yesterday; in the small hours you are still inside last night. */
  function lastNight(date) {
    const d = date ? new Date(date) : new Date();
    d.setDate(d.getDate() - (d.getHours() < 5 ? 2 : 1));
    return ymd(d);
  }

  const fmt = (opts) => new Intl.DateTimeFormat('en-GB', opts);
  const F = {
    dow: fmt({ weekday: 'short' }),
    month: fmt({ month: 'long' }),
    monthYear: fmt({ month: 'long', year: 'numeric' }),
    dayMonth: fmt({ day: 'numeric', month: 'short' }),
    long: fmt({ weekday: 'long', day: 'numeric', month: 'long' })
  };

  /** 7.5 -> "7h 30m" */
  function fmtDur(hours) {
    if (hours == null || isNaN(hours)) return '—';
    let h = Math.floor(hours), m = Math.round((hours - h) * 60);
    if (m === 60) { h++; m = 0; }
    return h + 'h ' + pad(m) + 'm';
  }
  /** 7.5 -> "7:30" */
  function fmtHM(hours) {
    if (hours == null || isNaN(hours)) return '—';
    let h = Math.floor(hours), m = Math.round((hours - h) * 60);
    if (m === 60) { h++; m = 0; }
    return h + ':' + pad(m);
  }
  function clock(d) { d = d || new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function mmss(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + pad(s % 60); }

  window.Store = { read, write, remove, pad, ymd, parseYMD, addDays, lastNight, F, fmtDur, fmtHM, clock, mmss };
})();
