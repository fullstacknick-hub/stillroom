/* 枕月 · store — tiny localStorage layer + date helpers */
(function () {
  'use strict';
  const NS = 'zhenyue.';
  let memory = {}; // fallback when storage is blocked

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(NS + key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (e) {
      return key in memory ? memory[key] : fallback;
    }
  }
  function write(key, value) {
    memory[key] = value;
    try { localStorage.setItem(NS + key, JSON.stringify(value)); } catch (e) { /* private mode */ }
  }
  function remove(key) {
    delete memory[key];
    try { localStorage.removeItem(NS + key); } catch (e) {}
  }

  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  function parseYMD(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
  function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }

  /** The "night" a moment belongs to: before noon counts as the previous evening. */
  function nightOf(date) {
    const d = date ? new Date(date) : new Date();
    if (d.getHours() < 12) d.setDate(d.getDate() - 1);
    return ymd(d);
  }

  /** The most recent night that has already been slept: yesterday's date after 5am,
      the day before during the small hours (you are still inside last night). */
  function lastNight(date) {
    const d = date ? new Date(date) : new Date();
    d.setDate(d.getDate() - (d.getHours() < 5 ? 2 : 1));
    return ymd(d);
  }

  const CN_NUM = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  function cnNum(n) {
    if (n <= 10) return CN_NUM[n];
    if (n < 20) return '十' + CN_NUM[n - 10];
    const t = Math.floor(n / 10), o = n % 10;
    return CN_NUM[t] + '十' + (o ? CN_NUM[o] : '');
  }
  const cnMonth = m => (m === 11 ? '十一' : m === 12 ? '十二' : cnNum(m)) + '月';
  const cnDate = d => cnMonth(d.getMonth() + 1) + cnNum(d.getDate());

  function fmtDur(hours) {
    if (hours == null || isNaN(hours)) return '—';
    const h = Math.floor(hours), m = Math.round((hours - h) * 60);
    return m === 60 ? (h + 1) + '时' : h + '时' + (m ? pad(m) + '分' : '');
  }

  window.Store = { read, write, remove, ymd, parseYMD, addDays, nightOf, lastNight, cnNum, cnMonth, cnDate, fmtDur, pad };
})();
