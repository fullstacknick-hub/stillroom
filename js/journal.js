/* Stillroom · journal — monthly calendar, morning check-in, fourteen-night trend.
   A night is keyed by the evening it began: the night of 12 Dec is logged on the 13th. */
(function () {
  'use strict';
  const S = window.Store;
  const KEY = 'journal';
  const QUALITY = ['', 'Restless', 'Light', 'Fair', 'Good', 'Deep'];
  const MOODS = ['Rested', 'Clear', 'Calm', 'Groggy', 'Anxious', 'Heavy', 'Vivid dreams'];
  const SVGNS = 'http://www.w3.org/2000/svg';

  let month = null;        // first day of the month on screen
  let selected = null;     // 'YYYY-MM-DD'
  let form = { quality: 3, moods: [] };
  let onChange = null;
  const $ = id => document.getElementById(id);

  const all = () => S.read(KEY, {});
  const get = d => all()[d] || null;
  function put(d, entry) { const j = all(); j[d] = entry; S.write(KEY, j); }
  function del(d) { const j = all(); delete j[d]; S.write(KEY, j); }
  const isEmpty = () => Object.keys(all()).length === 0;

  const toMin = hhmm => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  function duration(bed, wake) {
    let d = toMin(wake) - toMin(bed);
    if (d <= 0) d += 1440;
    return d / 60;
  }

  /* ---------------- init + form ---------------- */
  function init(cb) {
    onChange = cb;
    selected = S.lastNight();
    const d = S.parseYMD(selected);
    month = new Date(d.getFullYear(), d.getMonth(), 1);

    $('calPrev').addEventListener('click', () => { month = new Date(month.getFullYear(), month.getMonth() - 1, 1); renderCal(); });
    $('calNext').addEventListener('click', () => { month = new Date(month.getFullYear(), month.getMonth() + 1, 1); renderCal(); });
    $('calToday').addEventListener('click', () => select(S.lastNight()));

    const q = $('logQuality');
    q.innerHTML = QUALITY.slice(1).map((name, i) => `<button type="button" role="radio" data-q="${i + 1}" aria-checked="false" aria-label="${i + 1} of 5, ${name}"><b>${i + 1}</b>${name}</button>`).join('');
    q.addEventListener('click', e => { const b = e.target.closest('button'); if (b) setQuality(+b.dataset.q); });
    q.addEventListener('keydown', e => {
      const dir = (e.key === 'ArrowRight' || e.key === 'ArrowUp') ? 1 : (e.key === 'ArrowLeft' || e.key === 'ArrowDown') ? -1 : 0;
      if (!dir) return; e.preventDefault();
      setQuality(Math.max(1, Math.min(5, form.quality + dir)));
      q.querySelector(`[data-q="${form.quality}"]`).focus();
    });

    const m = $('logMood');
    m.innerHTML = MOODS.map(t => `<button type="button" class="tag" aria-pressed="false" data-m="${t}">${t}</button>`).join('');
    m.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const t = b.dataset.m, i = form.moods.indexOf(t);
      if (i > -1) form.moods.splice(i, 1); else form.moods.push(t);
      paintMoods();
    });

    $('logBed').addEventListener('input', paintDur);
    $('logWake').addEventListener('input', paintDur);
    $('logNote').addEventListener('input', () => { $('noteCount').textContent = $('logNote').value.length + '/140'; });

    $('logForm').addEventListener('submit', e => {
      e.preventDefault();
      const bed = $('logBed').value, wake = $('logWake').value;
      if (!bed || !wake) return;
      put(selected, { bed, wake, hours: +duration(bed, wake).toFixed(2), quality: form.quality, moods: form.moods.slice(), note: $('logNote').value.trim(), at: Date.now() });
      render();
      onChange && onChange('saved', selected);
    });
    $('logDelete').addEventListener('click', () => {
      del(selected); render(); onChange && onChange('deleted', selected);
    });
    $('sampleBtn').addEventListener('click', () => { fillSample(); render(); onChange && onChange('sample'); });
  }

  function setQuality(qv) {
    form.quality = qv;
    $('logQuality').querySelectorAll('button').forEach(b => {
      const on = +b.dataset.q === qv;
      b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1;
    });
    $('logQLabel').textContent = QUALITY[qv];
  }
  function paintMoods() {
    $('logMood').querySelectorAll('.tag').forEach(b => b.setAttribute('aria-pressed', form.moods.includes(b.dataset.m)));
  }
  function paintDur() {
    const b = $('logBed').value, w = $('logWake').value;
    $('logDur').textContent = b && w ? S.fmtDur(duration(b, w)) : '—';
  }

  function select(d) {
    selected = d;
    const x = S.parseYMD(d);
    if (x.getMonth() !== month.getMonth() || x.getFullYear() !== month.getFullYear()) month = new Date(x.getFullYear(), x.getMonth(), 1);
    render();
  }

  function fillForm() {
    const e = get(selected), d = S.parseYMD(selected);
    const next = S.addDays(d, 1);
    $('logDate').textContent = 'The night of ' + S.F.long.format(d);
    $('logTitle').textContent = e ? 'Saved. Edit anything that’s off.' : (selected === S.lastNight() ? 'How was last night?' : 'How was this night?');
    $('logBed').value = e ? e.bed : '23:30';
    $('logWake').value = e ? e.wake : '07:00';
    $('logNote').value = e ? (e.note || '') : '';
    $('noteCount').textContent = $('logNote').value.length + '/140';
    form.moods = e ? (e.moods || []).slice() : [];
    setQuality(e ? e.quality : 3);
    paintMoods(); paintDur();
    $('logSave').querySelector('span').textContent = e ? 'Update night' : 'Save night';
    $('logDelete').classList.toggle('hidden', !e);
    $('logWake').setAttribute('aria-label', 'Awake on ' + S.F.dayMonth.format(next));
  }

  /* ---------------- calendar ---------------- */
  function renderCal() {
    const j = all(), today = S.ymd(new Date()), maxNight = S.lastNight();
    $('calTitle').textContent = S.F.monthYear.format(month);
    const first = new Date(month);
    const lead = (first.getDay() + 6) % 7; // Monday first
    const start = S.addDays(first, -lead);
    const daysIn = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const cells = Math.ceil((lead + daysIn) / 7) * 7;
    let h = '';
    for (let i = 0; i < cells; i++) {
      const d = S.addDays(start, i), k = S.ymd(d), e = j[k];
      const out = d.getMonth() !== month.getMonth();
      const future = k > maxNight;
      const cls = ['day', e ? 'has' : '', out ? 'out' : '', k === today ? 'today' : '', k === selected ? 'sel' : ''].join(' ');
      const label = S.F.long.format(d) + (e ? ', ' + S.fmtDur(e.hours) + ', ' + QUALITY[e.quality] : future ? ', not yet' : ', not logged');
      h += `<button type="button" class="${cls}" data-d="${k}" ${future ? 'disabled' : ''} aria-label="${label}" ${k === selected ? 'aria-current="date"' : ''}>
        <span class="d-num">${d.getDate()}</span>
        ${e ? `<span class="d-dur">${S.fmtHM(e.hours)}</span><i class="d-q" style="--q:${e.quality / 5}"></i>` : ''}
      </button>`;
    }
    const g = $('calGrid');
    g.innerHTML = h;
    g.onclick = ev => { const b = ev.target.closest('.day'); if (b && !b.disabled) { select(b.dataset.d); } };
    g.onkeydown = ev => {
      const b = ev.target.closest('.day'); if (!b) return;
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[ev.key];
      if (!step) return;
      ev.preventDefault();
      const n = S.ymd(S.addDays(S.parseYMD(b.dataset.d), step));
      if (n > maxNight) return;
      select(n);
      const nb = $('calGrid').querySelector(`[data-d="${n}"]`); nb && nb.focus();
    };
  }

  /* ---------------- trends ---------------- */
  function recent(n, endKey) {
    const j = all(), out = [];
    let d = S.parseYMD(endKey || S.lastNight());
    for (let i = 0; i < n; i++) { const k = S.ymd(d); out.unshift({ date: k, d: new Date(d), e: j[k] || null }); d = S.addDays(d, -1); }
    return out;
  }
  function streak() {
    const j = all(); let n = 0, d = S.parseYMD(S.lastNight());
    if (!j[S.ymd(d)]) d = S.addDays(d, -1);
    while (j[S.ymd(d)]) { n++; d = S.addDays(d, -1); }
    return n;
  }
  function bedSpread(list) {
    const mins = list.map(x => { let m = toMin(x.e.bed); if (m < 720) m += 1440; return m; });
    if (mins.length < 2) return null;
    const avg = mins.reduce((a, b) => a + b, 0) / mins.length;
    return Math.round(Math.sqrt(mins.reduce((a, b) => a + (b - avg) * (b - avg), 0) / mins.length));
  }

  function renderChart(nights) {
    const W = 960, H = 240, L = 46, R = 18, T = 14, B = 196;
    const lo = 3, hi = 11;
    const y = h => B - (Math.max(lo, Math.min(hi, h)) - lo) / (hi - lo) * (B - T);
    const x = i => L + i * (W - L - R) / (nights.length - 1);
    let s = `<defs><linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8FA393" stop-opacity=".22"/><stop offset="1" stop-color="#8FA393" stop-opacity="0"/></linearGradient></defs>`;
    s += `<desc id="chartDesc">Hours asleep over the last fourteen nights</desc>`;
    [4, 6, 10].forEach(h => { s += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(h)}" y2="${y(h)}"/><text class="muted" x="${L - 10}" y="${y(h) + 4}" text-anchor="end">${h}h</text>`; });
    s += `<line class="ref" x1="${L}" x2="${W - R}" y1="${y(8)}" y2="${y(8)}"/><text x="${L - 10}" y="${y(8) + 4}" text-anchor="end">8h</text>`;
    s += `<line class="grid" x1="${L}" x2="${W - R}" y1="${B}" y2="${B}"/>`;

    const pts = nights.map((n, i) => n.e ? [x(i), y(n.e.hours), n] : null).filter(Boolean);
    if (pts.length >= 2) {
      let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
        const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
        const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
        d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
      }
      s += `<path class="area" d="${d} L${pts[pts.length - 1][0].toFixed(1)},${B} L${pts[0][0].toFixed(1)},${B} Z"/>`;
      s += `<path class="line" d="${d}"/>`;
    }
    nights.forEach((n, i) => {
      if (!n.e) s += `<line class="miss" x1="${x(i)}" x2="${x(i)}" y1="${B - 5}" y2="${B + 5}"/>`;
    });
    pts.forEach(([px, py, n]) => {
      s += `<circle class="dot ${n.e.quality <= 2 ? 'lo' : ''}" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${2.5 + n.e.quality * .9}"><title>${S.F.long.format(n.d)} · ${S.fmtDur(n.e.hours)} · ${QUALITY[n.e.quality]}</title></circle>`;
    });
    nights.forEach((n, i) => {
      s += `<text class="${n.e ? '' : 'muted'}" x="${x(i)}" y="${B + 24}" text-anchor="middle">${S.pad(n.d.getDate())}</text>`;
      if (i === 0 || n.d.getDay() === 1) s += `<text class="muted" x="${x(i)}" y="${B + 42}" text-anchor="middle">${S.F.dow.format(n.d)}</text>`;
    });
    $('chart').innerHTML = s;
  }

  function renderTrends() {
    const nights = recent(14), logged = nights.filter(n => n.e);
    renderChart(nights);
    const avgH = logged.length ? logged.reduce((a, n) => a + n.e.hours, 0) / logged.length : null;
    const avgQ = logged.length ? logged.reduce((a, n) => a + n.e.quality, 0) / logged.length : null;
    const spread = bedSpread(logged);
    $('stats').innerHTML = `
      <div><span class="h-label">Average sleep</span><b>${avgH != null ? S.fmtDur(avgH) : '—'}</b></div>
      <div><span class="h-label">Average quality</span><b>${avgQ != null ? avgQ.toFixed(1) + '<small style="font-size:.6em;color:var(--paper-3)"> / 5</small>' : '—'}</b></div>
      <div><span class="h-label">Bedtime spread</span><b>${spread != null ? '±' + spread + ' min' : '—'}</b></div>
      <div><span class="h-label">Nights logged</span><b>${logged.length}<small style="font-size:.6em;color:var(--paper-3)"> / 14</small></b></div>`;
    $('trendWords').textContent = words(logged, avgH, spread);
    $('chart').setAttribute('aria-label', logged.length ? `Hours asleep, last fourteen nights. ${logged.length} logged, average ${S.fmtDur(avgH)}.` : 'No nights logged in the last fourteen.');
    $('sampleRow').classList.toggle('hidden', !isEmpty());
  }

  function words(logged, avgH, spread) {
    if (!logged.length) return 'Nothing logged yet. Each morning, note when you went to bed, when you woke, and how it felt. A pattern shows up within a week or so.';
    if (logged.length < 4) return 'A few more mornings and this will have something useful to say.';
    const out = [];
    if (avgH < 6.5) out.push(`You’re averaging ${S.fmtDur(avgH)}, well under the seven to nine hours most adults need.`);
    else if (avgH < 7) out.push(`You’re averaging ${S.fmtDur(avgH)}, a little under seven hours.`);
    else if (avgH <= 9) out.push(`You’re averaging ${S.fmtDur(avgH)}, inside the seven-to-nine-hour range.`);
    else out.push(`You’re averaging ${S.fmtDur(avgH)}, on the long side.`);
    if (spread != null) {
      if (spread > 45) out.push(`Bedtimes move around by about ±${spread} minutes. A steadier bedtime is often the easiest improvement.`);
      else out.push(`Bedtimes are fairly steady (±${spread} min).`);
    }
    const longN = logged.filter(n => n.e.hours >= 7.25), shortN = logged.filter(n => n.e.hours < 7);
    if (longN.length >= 2 && shortN.length >= 2) {
      const ql = longN.reduce((a, n) => a + n.e.quality, 0) / longN.length, qs = shortN.reduce((a, n) => a + n.e.quality, 0) / shortN.length;
      if (ql - qs >= .6) out.push('Your better-rated nights tend to be the longer ones.');
      else if (qs - ql >= .6) out.push('Interestingly, your shorter nights are rated just as well or better.');
    }
    return out.join(' ');
  }

  /* deterministic sample fortnight so the page can be read with data */
  function fillSample() {
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const j = all();
    recent(14).forEach((n, i) => {
      if (j[n.date] || (i % 6 === 4)) return;
      const bedM = 22 * 60 + 40 + Math.round(rnd() * 100) + (n.d.getDay() === 5 || n.d.getDay() === 6 ? 50 : 0);
      const hours = 6 + rnd() * 2.4;
      const wakeM = (bedM + Math.round(hours * 60)) % 1440;
      const hm = m => S.pad(Math.floor((m % 1440) / 60)) + ':' + S.pad(m % 60);
      const q = Math.max(1, Math.min(5, Math.round((hours - 5.4) * 1.3 + rnd() * 1.2)));
      j[n.date] = { bed: hm(bedM), wake: hm(wakeM), hours: +duration(hm(bedM), hm(wakeM)).toFixed(2), quality: q,
        moods: q >= 4 ? ['Rested'] : q <= 2 ? ['Groggy'] : ['Calm'], note: '', sample: true, at: Date.now() };
    });
    S.write(KEY, j);
  }

  function render() { renderCal(); fillForm(); renderTrends(); }

  window.Journal = {
    init, render, select, get, all, recent, streak, duration, QUALITY,
    lastNightEntry: () => get(S.lastNight())
  };
})();
