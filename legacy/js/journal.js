/* 枕月 · journal — a moon for every night, kept in localStorage */
(function () {
  'use strict';
  const S = window.Store;
  const KEY = 'journal';
  const QUALITY = ['', '辗转', '浅眠', '尚好', '安稳', '酣眠'];
  const MOODS = ['安稳', '清爽', '多梦', '易醒', '疲惫', '焦躁', '温柔', '空白'];
  let uid = 0;

  let month = null;     // Date (first of month) being shown
  let selected = null;  // 'YYYY-MM-DD'
  let form = { quality: 3, moods: [] };
  let onChange = null;
  const $ = id => document.getElementById(id);

  const all = () => S.read(KEY, {});
  const get = d => all()[d] || null;
  function put(d, entry) { const j = all(); j[d] = entry; S.write(KEY, j); }
  function del(d) { const j = all(); delete j[d]; S.write(KEY, j); }

  const toMin = hhmm => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  function duration(bed, wake) {
    let d = toMin(wake) - toMin(bed);
    if (d <= 0) d += 1440;
    return d / 60;
  }

  /** SVG moon whose lit fraction follows quality (0 = empty ring). */
  function moon(q, size, cls) {
    const r = 10, id = 'mm' + (++uid);
    const lit = q / 5;
    const off = (1 - lit) * 2 * r;
    return `<svg class="moon ${cls || ''}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="${r}" class="moon-bg"/>
      ${q > 0 ? `<mask id="${id}"><rect width="24" height="24" fill="#fff"/><circle cx="${12 - off}" cy="12" r="${r + .4}" fill="#000"/></mask>
      <circle cx="12" cy="12" r="${r}" class="moon-lit" mask="url(#${id})"/>` : ''}
    </svg>`;
  }

  function init(cb) {
    onChange = cb;
    const last = S.parseYMD(S.lastNight());
    month = new Date(last.getFullYear(), last.getMonth(), 1);
    selected = S.lastNight();

    $('calPrev').onclick = () => { month = new Date(month.getFullYear(), month.getMonth() - 1, 1); renderCal(); };
    $('calNext').onclick = () => { month = new Date(month.getFullYear(), month.getMonth() + 1, 1); renderCal(); };
    $('calToday').onclick = () => { const l = S.parseYMD(S.lastNight()); month = new Date(l.getFullYear(), l.getMonth(), 1); select(S.lastNight()); };

    // quality moons
    const qWrap = $('logQuality');
    qWrap.innerHTML = [1, 2, 3, 4, 5].map(q => `<button type="button" role="radio" data-q="${q}" aria-label="${QUALITY[q]}">${moon(q, 30)}</button>`).join('');
    qWrap.addEventListener('click', e => { const b = e.target.closest('button'); if (b) setQuality(+b.dataset.q); });
    qWrap.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { setQuality(Math.min(5, form.quality + 1)); e.preventDefault(); qWrap.querySelector(`[data-q="${form.quality}"]`).focus(); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { setQuality(Math.max(1, form.quality - 1)); e.preventDefault(); qWrap.querySelector(`[data-q="${form.quality}"]`).focus(); }
    });

    const mWrap = $('logMood');
    mWrap.innerHTML = MOODS.map(m => `<button type="button" data-m="${m}" aria-pressed="false">${m}</button>`).join('');
    mWrap.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const m = b.dataset.m, i = form.moods.indexOf(m);
      if (i >= 0) form.moods.splice(i, 1); else form.moods.push(m);
      paintMoods();
    });

    ['logBed', 'logWake'].forEach(id => $(id).addEventListener('input', paintDur));

    $('logForm').addEventListener('submit', e => {
      e.preventDefault();
      const bed = $('logBed').value, wake = $('logWake').value;
      if (!bed || !wake) return;
      const existed = !!get(selected);
      put(selected, { bed, wake, hours: +duration(bed, wake).toFixed(2), quality: form.quality, moods: form.moods.slice(), note: $('logNote').value.trim(), saved: Date.now() });
      render();
      onChange && onChange(existed ? '已改写这一夜' : '已收下这一夜');
    });
    $('logDelete').onclick = () => {
      del(selected); render();
      onChange && onChange('这一夜，已轻轻抹去');
    };
    render();
  }

  function setQuality(q) {
    form.quality = q;
    $('logQualityLabel').textContent = QUALITY[q];
    $('logQuality').querySelectorAll('button').forEach(b => {
      const on = +b.dataset.q <= q;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', +b.dataset.q === q ? 'true' : 'false');
      b.tabIndex = +b.dataset.q === q ? 0 : -1;
    });
  }
  function paintMoods() {
    $('logMood').querySelectorAll('button').forEach(b => {
      const on = form.moods.includes(b.dataset.m);
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    });
  }
  function paintDur() {
    const b = $('logBed').value, w = $('logWake').value;
    $('logDur').textContent = b && w ? S.fmtDur(duration(b, w)) : '—';
  }

  function select(d) {
    selected = d;
    const dt = S.parseYMD(d);
    if (dt.getMonth() !== month.getMonth() || dt.getFullYear() !== month.getFullYear()) month = new Date(dt.getFullYear(), dt.getMonth(), 1);
    renderCal(); fillForm();
  }

  function fillForm() {
    const e = get(selected), dt = S.parseYMD(selected);
    const isLast = selected === S.lastNight();
    $('logDateLabel').textContent = S.cnDate(dt) + '日的夜' + (isLast ? ' · 昨夜' : '');
    $('logTitle').textContent = e ? '这一夜，你写下过' : (isLast ? '昨夜，睡得怎么样？' : '这一夜，怎么样？');
    $('logBed').value = e ? e.bed : (S.read('prefs', {}).lastBed || '23:30');
    $('logWake').value = e ? e.wake : (S.read('prefs', {}).lastWake || '07:00');
    $('logNote').value = e ? (e.note || '') : '';
    form.moods = e ? (e.moods || []).slice() : [];
    setQuality(e ? e.quality : 3);
    paintMoods(); paintDur();
    $('logSave').querySelector('span').textContent = e ? '改写这一夜' : '收下这一夜';
    $('logDelete').classList.toggle('hidden', !e);
  }

  function renderCal() {
    const y = month.getFullYear(), m = month.getMonth();
    $('calTitle').innerHTML = `${S.cnMonth(m + 1)}<span class="en"> ${y}</span>`;
    const first = new Date(y, m, 1), startDow = (first.getDay() + 6) % 7;
    const days = new Date(y, m + 1, 0).getDate();
    const j = all(), lastNight = S.lastNight(), todayStr = S.ymd(new Date());
    let html = '';
    for (let i = 0; i < startDow; i++) html += '<span class="cal-pad"></span>';
    for (let d = 1; d <= days; d++) {
      const key = S.ymd(new Date(y, m, d)), e = j[key];
      const future = key > lastNight;
      const cls = ['cal-day', e ? 'has' : '', key === selected ? 'sel' : '', key === lastNight ? 'last' : '', key === todayStr ? 'today' : '', future ? 'future' : ''].join(' ');
      html += `<button class="${cls}" data-d="${key}" ${future ? 'disabled' : ''} aria-label="${S.cnDate(new Date(y, m, d))}日${e ? '，已记录，' + QUALITY[e.quality] + '，' + S.fmtDur(e.hours) : ''}">
        <span class="cd-n">${d}</span>${moon(e ? e.quality : 0, 22)}<span class="cd-h">${e ? S.fmtDur(e.hours) : ''}</span></button>`;
    }
    const grid = $('calGrid');
    grid.innerHTML = html;
    grid.onclick = ev => { const b = ev.target.closest('.cal-day'); if (b && !b.disabled) select(b.dataset.d); };
  }

  /* ---------- trends ---------- */
  function recent(n) {
    const j = all(), out = [];
    let d = S.parseYMD(S.lastNight());
    for (let i = 0; i < n; i++) { const k = S.ymd(d); out.unshift({ date: k, d: new Date(d), e: j[k] || null }); d = S.addDays(d, -1); }
    return out;
  }

  function streak() {
    const j = all(); let n = 0, d = S.parseYMD(S.lastNight());
    if (!j[S.ymd(d)]) d = S.addDays(d, -1); // allow last night still unlogged
    while (j[S.ymd(d)]) { n++; d = S.addDays(d, -1); }
    return n;
  }

  function bedSpread(list) {
    const mins = list.map(x => { let m = toMin(x.e.bed); if (m < 720) m += 1440; return m; });
    if (mins.length < 2) return null;
    const avg = mins.reduce((a, b) => a + b, 0) / mins.length;
    return Math.round(Math.sqrt(mins.reduce((a, b) => a + (b - avg) * (b - avg), 0) / mins.length));
  }

  function renderTrends() {
    const nights = recent(14), logged = nights.filter(n => n.e);
    const svg = $('tideChart');
    const Wd = 560, Ht = 180, padX = 22, top = 18, bot = 148;
    const yOf = h => bot - (Math.max(3, Math.min(11, h)) - 3) / 8 * (bot - top);
    const xOf = i => padX + i * (Wd - padX * 2) / 13;
    let s = `<defs><linearGradient id="tideFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#efe3c8" stop-opacity=".10"/><stop offset="1" stop-color="#efe3c8" stop-opacity="0"/></linearGradient></defs>`;
    [6, 8].forEach(h => { s += `<line x1="${padX}" x2="${Wd - padX}" y1="${yOf(h)}" y2="${yOf(h)}" class="tc-guide"/><text x="${Wd - padX + 4}" y="${yOf(h) + 3}" class="tc-gl">${h}h</text>`; });
    const pts = nights.map((n, i) => n.e ? [xOf(i), yOf(n.e.hours), n] : null).filter(Boolean);
    if (pts.length >= 2) {
      let d = `M${pts[0][0]},${pts[0][1]}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
        const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
        const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
        d += ` C${c1x},${c1y} ${c2x},${c2y} ${p2[0]},${p2[1]}`;
      }
      s += `<path d="${d} L${pts[pts.length - 1][0]},${bot + 14} L${pts[0][0]},${bot + 14} Z" fill="url(#tideFill)"/>`;
      s += `<path d="${d}" class="tc-line"/>`;
    }
    pts.forEach(([x, y, n]) => { s += `<circle cx="${x}" cy="${y}" r="${2 + n.e.quality * .8}" class="tc-dot"><title>${S.cnDate(n.d)} · ${S.fmtDur(n.e.hours)} · ${QUALITY[n.e.quality]}</title></circle>`; });
    nights.forEach((n, i) => { s += `<text x="${xOf(i)}" y="${Ht - 6}" class="tc-x ${n.e ? 'on' : ''}">${n.d.getDate()}</text>`; });
    svg.innerHTML = s;

    const avgH = logged.length ? logged.reduce((a, n) => a + n.e.hours, 0) / logged.length : null;
    const avgQ = logged.length ? logged.reduce((a, n) => a + n.e.quality, 0) / logged.length : null;
    const spread = bedSpread(logged);
    $('stats').innerHTML = `
      <div><span class="micro">平均时长</span><b>${avgH != null ? S.fmtDur(avgH) : '—'}</b></div>
      <div><span class="micro">平均满盈</span><b>${avgQ != null ? moon(Math.round(avgQ), 20, 'inline') + ' ' + QUALITY[Math.round(avgQ)] : '—'}</b></div>
      <div><span class="micro">就寝波动</span><b>${spread != null ? '±' + spread + '分' : '—'}</b></div>
      <div><span class="micro">连续记录</span><b>${streak()} 夜</b></div>`;

    $('trendWords').textContent = words(nights, logged, avgH, spread);
  }

  function words(nights, logged, avgH, spread) {
    if (!logged.length) return '还没有月亮。从昨夜开始，为它留一枚吧——潮汐要几夜之后才看得见形状。';
    if (logged.length < 3) return '已经有了最初的几枚月亮。再多记几夜，这片水面就会显出你的潮汐。';
    const a = nights.slice(7).filter(n => n.e), b = nights.slice(0, 7).filter(n => n.e);
    const parts = [];
    if (a.length >= 2 && b.length >= 2) {
      const da = a.reduce((x, n) => x + n.e.hours, 0) / a.length, db = b.reduce((x, n) => x + n.e.hours, 0) / b.length;
      const diff = Math.round((da - db) * 60);
      if (diff > 15) parts.push(`这一周比上一周平均多睡了 ${diff} 分钟，潮水在慢慢涨回来。`);
      else if (diff < -15) parts.push(`这一周比上一周少睡了 ${-diff} 分钟。不必责备自己，今夜早一点点就好。`);
      else parts.push('这两周的睡眠时长很平稳，像一片没有风的水面。');
    } else if (avgH != null) {
      parts.push(avgH >= 7 ? '你的睡眠时长落在舒适的区间里。' : '平均睡眠略少于七小时，可以试着把仪式提早十五分钟。');
    }
    if (spread != null) parts.push(spread <= 30 ? '入睡时间很规律，身体已经认得夜晚的方向。' : spread <= 60 ? '入睡时间有些起伏，一个固定的小仪式会帮你稳住它。' : '入睡时间起伏较大——先试着固定起床时间，夜晚会自己靠岸。');
    return parts.join('');
  }

  function render() { renderCal(); fillForm(); renderTrends(); }

  function lastNight() { return get(S.lastNight()); }
  function week() { return recent(7); }

  window.Journal = { init, render, select, get, all, put, lastNight, week, moon, streak, QUALITY, duration };
})();
