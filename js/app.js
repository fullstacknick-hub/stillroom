/* Stillroom · app — routing, view transitions, Tonight, Profile flow, Drift controls. */
(function () {
  'use strict';
  const S = Store, E = Engine, P = Profile, J = Journal;
  const $ = id => document.getElementById(id);
  const reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const VIEWS = ['tonight', 'profile', 'drift', 'reflect'];

  const prefs = Object.assign({ breath: '478', minutes: 5, tone: true, volume: .8, mix: null, preset: null }, S.read('prefs', {}));
  const savePrefs = () => S.write('prefs', prefs);
  let profile = S.read('profile', null); // { type, answers, at }
  let view = null;

  /* ============================================================ helpers */
  let toastT = 0;
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200);
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const presetById = id => E.PRESETS.find(p => p.id === id);
  const modeById = id => Breath.MODES.find(m => m.id === id) || Breath.MODES[0];
  const qdots = q => `<span class="qdots" aria-label="Quality ${q} of 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= q ? 'on' : ''}"></i>`).join('')}</span>`;
  function mixName() {
    const p = presetById(E.presetId);
    if (p) return p.name;
    const a = E.activeLayers();
    return a.length ? a.slice(0, 2).map(d => d.name).join(' + ') + (a.length > 2 ? ' + ' + (a.length - 2) : '') : 'Soundscape';
  }

  /* ============================================================ router */
  function route() {
    let v = (location.hash || '').replace('#', '');
    if (!VIEWS.includes(v)) v = 'tonight';
    show(v);
  }

  function show(v) {
    if (v === view) return;
    const prev = view && document.querySelector(`.view[data-view="${view}"]`);
    const next = document.querySelector(`.view[data-view="${v}"]`);
    const first = !view;
    view = v;
    document.body.dataset.view = v;
    document.querySelectorAll('[data-nav]').forEach(a => {
      if (a.dataset.nav === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (v === 'tonight') renderTonight();
    if (v === 'reflect') J.render();
    if (v === 'profile') showPane(quiz.step >= 0 ? 'pQuiz' : profile ? 'pResult' : 'pIntro');
    Atmosphere.setView(v);
    paintNowPlaying();

    const enter = () => {
      next.classList.add('on');
      requestAnimationFrame(() => requestAnimationFrame(() => next.classList.add('in')));
      if (!first) { window.scrollTo(0, 0); $('stage').focus({ preventScroll: true }); }
    };
    if (prev) {
      prev.classList.remove('in');
      setTimeout(() => { prev.classList.remove('on'); enter(); }, reduce.matches ? 60 : 320);
    } else enter();
  }

  /* ============================================================ clock */
  function partOfDay(h) {
    if (h >= 5 && h < 12) return 'morning';
    if (h >= 12 && h < 17) return 'afternoon';
    if (h >= 17 && h < 21) return 'evening';
    if (h >= 21) return 'late';
    return 'small';
  }
  let lastMinute = -1;
  function tickClock() {
    const now = new Date();
    $('clock').textContent = S.clock(now);
    $('clock').setAttribute('datetime', now.toISOString());
    if (now.getMinutes() !== lastMinute) { lastMinute = now.getMinutes(); if (view === 'tonight') renderTonight(true); }
  }

  /* ============================================================ 01 tonight */
  const GREET = {
    morning:   ['Good morning.', 'How did you sleep? Note it down while it’s still fresh.'],
    afternoon: ['Good afternoon.', 'Tonight’s room is ready whenever you are. Nothing to do yet.'],
    evening:   ['Good evening.', 'A good time to start slowing down. Lower the lights, then the noise.'],
    late:      ['It’s late.', 'Let’s make it quieter.'],
    small:     ['Small hours.', 'Still awake? Keep it simple: one sound, slow breaths, no clock.']
  };

  function renderTonight(clockOnly) {
    const now = new Date(), pod = partOfDay(now.getHours());
    $('tEyebrow').textContent = (S.F.dow.format(now) + ' ' + now.getDate() + ' ' + now.toLocaleString('en-GB', { month: 'short' }) + ' — ' + S.clock(now)).toUpperCase();
    $('tGreeting').textContent = GREET[pod][0];
    $('tSub').textContent = GREET[pod][1];
    if (clockOnly) return;

    const T = profile && P.TYPES[profile.type];
    const preset = presetById(T ? T.preset : (prefs.preset || 'rain')) || E.PRESETS[0];
    const mode = modeById(T ? T.breath : prefs.breath);
    const ln = J.lastNightEntry();
    const rows = [];
    rows.push(['Profile', T ? `${esc(T.name)}<small>${esc(T.short)}</small>` : `Not set yet<small><a href="#profile">Six questions, about a minute →</a></small>`]);
    rows.push(['Soundscape', E.playing ? `${esc(mixName())} <span class="mono">· playing</span>` : `${esc(preset.name)}<small>${esc(preset.line)}</small>`]);
    rows.push(['Breathing', `${esc(mode.name)}<small class="mono">${mode.short}  ·  ${(60 / mode.phases.reduce((a, p) => a + p[1], 0)).toFixed(1)} breaths a minute</small>`]);
    rows.push(['Last night', ln ? `<span class="mono" style="color:var(--alabaster)">${S.fmtDur(ln.hours)}</span> &nbsp;${qdots(ln.quality)}<small class="mono">${ln.bed} → ${ln.wake}${ln.moods && ln.moods.length ? ' · ' + esc(ln.moods.join(', ')) : ''}</small>`
                                : `Not logged<small><a href="#reflect">Add it in the journal →</a></small>`]);
    $('tLedger').innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');

    const sec = $('tSecondary');
    if (!profile) { sec.textContent = 'Take the sleep profile'; sec.href = '#profile'; }
    else if (!ln) { sec.textContent = 'Log last night'; sec.href = '#reflect'; }
    else { sec.textContent = 'Open the journal'; sec.href = '#reflect'; }
    $('tBegin').querySelector('span').textContent = E.playing ? 'Return to tonight’s room' : 'Begin tonight’s ritual';

    renderWeek();
  }

  function renderWeek() {
    const nights = J.recent(7), logged = nights.filter(n => n.e);
    $('weekStrip').innerHTML = nights.map((n, i) => {
      const e = n.e, last = i === nights.length - 1;
      return `<li class="night ${e ? '' : 'empty'} ${last ? 'last' : ''}">
        <span class="n-day mono">${S.F.dow.format(n.d)}</span>
        <span class="n-date mono">${S.pad(n.d.getDate())}</span>
        <span class="n-bar" aria-hidden="true">${e ? `<i style="--h:${Math.min(1, e.hours / 11).toFixed(3)}"></i>` : ''}</span>
        <span class="n-dur mono">${e ? S.fmtHM(e.hours) : '—'}</span>
        ${e ? qdots(e.quality) : '<span class="qdots" aria-label="Not logged"><i></i><i></i><i></i><i></i><i></i></span>'}
      </li>`;
    }).join('');
    if (!logged.length) $('weekSum').textContent = 'Nothing logged this week yet. The dashed line marks eight hours.';
    else {
      const avg = logged.reduce((a, n) => a + n.e.hours, 0) / logged.length;
      $('weekSum').textContent = `${logged.length} of 7 nights logged · average ${S.fmtDur(avg)} · streak ${J.streak()}`;
    }
  }

  function beginRitual(typeKey) {
    const T = P.TYPES[typeKey || (profile && profile.type)];
    if (!E.playing) {
      const presetId = T ? T.preset : (prefs.preset || 'rain');
      if (T || !E.activeLayers().length) E.applyPreset(presetId);
      E.play();
    }
    if (T) setBreathMode(T.breath);
    location.hash = '#drift';
  }

  /* ============================================================ 02 profile */
  const quiz = { step: -1, answers: [] };

  function showPane(id) {
    ['pIntro', 'pQuiz', 'pResult'].forEach(p => $(p).classList.toggle('hidden', p !== (id || 'pIntro')));
    $('pSeeResult').classList.toggle('hidden', !profile);
  }

  function renderQuestion() {
    const Q = P.QUESTIONS[quiz.step], n = P.QUESTIONS.length;
    $('pCount').textContent = S.pad(quiz.step + 1) + ' / ' + S.pad(n);
    $('pBar').style.width = ((quiz.step) / n * 100) + '%';
    $('pQ').textContent = Q.q;
    $('pHint').textContent = Q.hint || '';
    $('pHint').classList.toggle('hidden', !Q.hint);
    const sel = quiz.answers[quiz.step];
    $('pOpts').setAttribute('aria-labelledby', 'pQ');
    $('pOpts').innerHTML = Q.opts.map((o, i) =>
      `<button class="opt" role="radio" aria-checked="${sel === i}" tabindex="${(sel == null ? i === 0 : sel === i) ? 0 : -1}" data-i="${i}">
        <span class="opt-k mono">${'ABCDE'[i]}</span><span class="opt-t">${esc(o[0])}</span></button>`).join('');
    // restart the pane animation for each question
    const pane = $('pQuiz'); pane.style.animation = 'none'; void pane.offsetWidth; pane.style.animation = '';
  }

  function startQuiz() { quiz.step = 0; quiz.answers = []; showPane('pQuiz'); renderQuestion(); focusFirstOpt(); }
  function focusFirstOpt() { const b = $('pOpts').querySelector('[tabindex="0"]'); b && b.focus({ preventScroll: true }); }

  function answer(i) {
    quiz.answers[quiz.step] = i;
    $('pOpts').querySelectorAll('.opt').forEach(b => b.setAttribute('aria-checked', +b.dataset.i === i));
    setTimeout(() => {
      if (quiz.step < P.QUESTIONS.length - 1) { quiz.step++; renderQuestion(); focusFirstOpt(); }
      else finishQuiz();
    }, reduce.matches ? 60 : 260);
  }

  function finishQuiz() {
    const type = P.score(quiz.answers);
    profile = { type, answers: quiz.answers.slice(), at: Date.now() };
    S.write('profile', profile);
    const T = P.TYPES[type];
    prefs.breath = T.breath; prefs.preset = T.preset; savePrefs();
    setBreathMode(T.breath);
    quiz.step = -1;
    renderResult(); showPane('pResult');
    $('rName').focus && $('rName').setAttribute('tabindex', '-1');
    $('rName').focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: reduce.matches ? 'auto' : 'smooth' });
  }

  function renderResult() {
    if (!profile) return;
    const T = P.TYPES[profile.type];
    const pr = presetById(T.preset), md = modeById(T.breath);
    $('rName').textContent = T.name;
    $('rDesc').textContent = T.desc;
    $('rNotes').innerHTML = T.notes.map(x => `<li>${esc(x)}</li>`).join('');
    $('rSteps').innerHTML = T.steps.map(x => `<li>${esc(x)}</li>`).join('');
    $('rxSound').innerHTML = `${esc(pr.name)}<small>${Object.keys(pr.mix).map(k => E.DEFS.find(d => d.id === k).name).join(' · ')}</small>`;
    $('rxBreath').innerHTML = `${esc(md.name)}<small>${md.short}</small>`;
  }

  function bindProfile() {
    $('pStart').addEventListener('click', startQuiz);
    $('pRetake').addEventListener('click', startQuiz);
    $('pSeeResult').addEventListener('click', () => { renderResult(); showPane('pResult'); });
    $('pBack').addEventListener('click', () => {
      if (quiz.step <= 0) { quiz.step = -1; showPane(profile ? 'pIntro' : 'pIntro'); return; }
      quiz.step--; renderQuestion(); focusFirstOpt();
    });
    $('pOpts').addEventListener('click', e => { const b = e.target.closest('.opt'); if (b) answer(+b.dataset.i); });
    $('pOpts').addEventListener('keydown', e => {
      const opts = [...$('pOpts').querySelectorAll('.opt')], i = opts.indexOf(document.activeElement);
      if (i < 0) return;
      const d = (e.key === 'ArrowDown' || e.key === 'ArrowRight') ? 1 : (e.key === 'ArrowUp' || e.key === 'ArrowLeft') ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const n = (i + d + opts.length) % opts.length;
      opts.forEach((b, k) => { b.tabIndex = k === n ? 0 : -1; });
      opts[n].focus();
    });
    $('rxBegin').addEventListener('click', () => beginRitual(profile.type));
    $('tBegin').addEventListener('click', () => beginRitual());
    if (profile) renderResult();
  }

  /* ============================================================ sliders */
  function bindSlider(el, axis, onSet, getV, text) {
    const valueAt = e => {
      const r = el.getBoundingClientRect();
      const v = axis === 'y' ? 1 - (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
      return Math.max(0, Math.min(1, v));
    };
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); el.focus({ preventScroll: true });
      el.setPointerCapture(e.pointerId); el.classList.add('drag');
      onSet(valueAt(e));
      const move = ev => onSet(valueAt(ev));
      const up = () => { el.classList.remove('drag'); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
      el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
    el.addEventListener('keydown', e => {
      const v = getV(); let n = null;
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') n = v + .05;
      if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') n = v - .05;
      if (e.key === 'PageUp') n = v + .2;
      if (e.key === 'PageDown') n = v - .2;
      if (e.key === 'Home') n = 0;
      if (e.key === 'End') n = 1;
      if (n != null) { e.preventDefault(); onSet(Math.max(0, Math.min(1, Math.round(n * 100) / 100))); }
    });
    el._text = text;
  }
  function paintSlider(el, v) {
    el.style.setProperty('--v', v);
    el.setAttribute('aria-valuenow', Math.round(v * 100));
    if (el._text) el.setAttribute('aria-valuetext', el._text(v));
  }

  /* ============================================================ 03 drift */
  const lastLevel = {};
  function buildDrift() {
    $('presets').innerHTML = E.PRESETS.map(p => `<button class="preset" data-p="${p.id}" aria-pressed="false" title="${esc(p.line)}">${esc(p.name)}</button>`).join('');
    $('presets').addEventListener('click', e => {
      const b = e.target.closest('.preset'); if (!b) return;
      E.applyPreset(b.dataset.p);
      if (!E.playing) E.play();
      prefs.preset = b.dataset.p;
      persistMix();
    });

    $('mixer').innerHTML = E.DEFS.map(d => `
      <div class="fader" data-id="${d.id}">
        <span class="f-val mono" aria-hidden="true">0.00</span>
        <div class="f-track" role="slider" tabindex="0" aria-orientation="vertical" aria-label="${d.name} level" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
          <span class="f-scale"></span><i class="f-fill"></i><b class="f-thumb"></b>
        </div>
        <button class="f-name" aria-pressed="false" title="Mute or unmute ${d.name}">${d.name}</button>
      </div>`).join('');
    $('mixer').querySelectorAll('.fader').forEach(f => {
      const id = f.dataset.id, track = f.querySelector('.f-track');
      bindSlider(track, 'y', v => { E.setLevel(id, v); if (v > .005 && !E.playing) E.play(); persistMix(); }, () => E.level(id), v => Math.round(v * 100) + ' percent');
      f.querySelector('.f-name').addEventListener('click', () => {
        const v = E.level(id);
        if (v > .005) { lastLevel[id] = v; E.setLevel(id, 0); }
        else { E.setLevel(id, lastLevel[id] || .5); if (!E.playing) E.play(); }
        persistMix();
      });
    });

    $('playBtn').addEventListener('click', () => { E.toggle(); });
    bindSlider($('masterVol'), 'x', v => { E.setVolume(v); prefs.volume = v; savePrefs(); }, () => E.volume, v => Math.round(v * 100) + ' percent');

    $('timerChips').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const m = +b.dataset.min;
      $('timerChips').querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', x === b));
      E.setTimer(m, () => toast('Sleep timer finished. The sound has faded out.'));
      if (m && !E.playing) E.play();
      if (m) toast(`Sound will fade out over the last ${Math.round(E.fadeWindow())} seconds of ${m} minutes.`);
    });

    // breath
    $('bModes').innerHTML = Breath.MODES.map(m => `<button class="bm" role="radio" aria-checked="false" data-m="${m.id}"><b>${m.name}</b><span class="mono">${m.short}</span></button>`).join('');
    $('bModes').addEventListener('click', e => { const b = e.target.closest('.bm'); if (b) { setBreathMode(b.dataset.m); prefs.breath = b.dataset.m; savePrefs(); } });
    radioKeys($('bModes'), '.bm', b => { setBreathMode(b.dataset.m); prefs.breath = b.dataset.m; savePrefs(); });
    $('bLen').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      $('bLen').querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', x === b));
      Breath.setMinutes(+b.dataset.min); prefs.minutes = +b.dataset.min; savePrefs();
    });
    $('bTone').checked = prefs.tone;
    $('bTone').addEventListener('change', () => { Breath.setTone($('bTone').checked); prefs.tone = $('bTone').checked; savePrefs(); });
    $('bToggle').addEventListener('click', () => Breath.toggle());

    Breath.init({
      stage: $('bStage'), word: $('bWord'), num: $('bNum'), sub: $('bSub'), meta: $('bMeta'),
      halo: $('bHalo'), prog: $('bProg'), ticks: $('bTicks')
    }, {
      onState: paintBreath,
      onComplete: n => toast(`${n} slow breaths. Nicely done.`)
    });
    Breath.setTone(prefs.tone);
    Breath.setMinutes(prefs.minutes);
    $('bLen').querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', +x.dataset.min === prefs.minutes));
    setBreathMode(prefs.breath);

    // mobile sound / breath switch
    const sw = document.querySelector('.drift-switch');
    const setMode = m => {
      $('view-drift').dataset.mode = m;
      sw.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', b.dataset.mode === m));
    };
    sw.addEventListener('click', e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.mode); });
    setMode('sound');

    $('lightsOut').addEventListener('click', () => Dim.show());
  }

  function radioKeys(group, sel, onPick) {
    group.addEventListener('keydown', e => {
      const items = [...group.querySelectorAll(sel)], i = items.indexOf(document.activeElement);
      if (i < 0) return;
      const d = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const n = items[(i + d + items.length) % items.length];
      onPick(n); n.focus();
    });
  }

  function setBreathMode(id) {
    Breath.setMode(id);
    $('bModes').querySelectorAll('.bm').forEach(b => { const on = b.dataset.m === Breath.mode.id; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
    $('bDesc').textContent = Breath.mode.desc;
    paintBreath();
  }
  function paintBreath() {
    const label = Breath.running ? 'Pause' : Breath.paused ? 'Resume' : 'Start breathing';
    $('bToggle').querySelector('span').textContent = label;
  }

  let persistT = 0;
  function persistMix() {
    clearTimeout(persistT);
    persistT = setTimeout(() => { prefs.mix = E.mixSnapshot(); prefs.preset = E.presetId; savePrefs(); }, 400);
  }

  function paintDrift() {
    document.querySelectorAll('.preset').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === E.presetId));
    document.querySelectorAll('.fader').forEach(f => {
      const v = E.level(f.dataset.id);
      paintSlider(f.querySelector('.f-track'), v);
      f.classList.toggle('on', v > .005);
      f.querySelector('.f-val').textContent = v.toFixed(2);
      f.querySelector('.f-name').setAttribute('aria-pressed', v > .005);
    });
    const pb = $('playBtn');
    pb.setAttribute('aria-label', E.playing ? 'Pause soundscape' : 'Play soundscape');
    document.body.classList.toggle('sounding', E.playing);
    paintSlider($('masterVol'), E.volume);
    $('masterVal').textContent = Math.round(E.volume * 100);
    const tm = E.timer, st = $('timerState');
    if (tm.active) {
      const ending = tm.remaining < E.fadeWindow();
      st.textContent = S.mmss(tm.remaining) + (ending ? ' · fading' : '');
      st.classList.toggle('ending', ending);
    } else {
      st.textContent = 'off'; st.classList.remove('ending');
      $('timerChips').querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', b.dataset.min === '0'));
    }
    paintNowPlaying();
  }

  function paintNowPlaying() {
    const show = E.playing && view !== 'drift';
    document.body.classList.toggle('np-show', show);
    $('npName').textContent = mixName();
    const tm = E.timer;
    $('npTimer').textContent = tm.active ? S.mmss(tm.remaining) : '';
    $('npPlay').setAttribute('aria-label', E.playing ? 'Pause soundscape' : 'Play soundscape');
  }

  /* ============================================================ keyboard */
  function bindKeys() {
    document.addEventListener('keydown', e => {
      if (Dim.open) return;
      const t = e.target, tag = t.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || t.isContentEditable;
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.key === 'd' || e.key === 'D')) { e.preventDefault(); Dim.show(); return; }
      if (e.code === 'Space' && view === 'drift' && tag !== 'BUTTON' && t.getAttribute('role') !== 'slider' && tag !== 'A') {
        e.preventDefault(); E.toggle();
      }
    });
  }

  /* ============================================================ boot */
  function boot() {
    // restore the last mix without starting sound (audio needs a user gesture)
    E.setVolume(prefs.volume);
    if (prefs.preset && presetById(prefs.preset)) E.applyPreset(prefs.preset);
    else if (prefs.mix && Object.keys(prefs.mix).length) Object.keys(prefs.mix).forEach(k => E.setLevel(k, prefs.mix[k], true));
    else E.applyPreset(profile ? P.TYPES[profile.type].preset : 'rain'); // first visit: a sensible starting mix

    Atmosphere.init();
    bindProfile();
    buildDrift();
    J.init((kind) => {
      if (kind === 'saved') toast('Saved. Thank you.');
      if (kind === 'deleted') toast('Night deleted.');
      if (kind === 'sample') toast('Sample nights added. Delete any of them from the calendar.');
      renderWeek();
    });
    Dim.init(mixName);
    bindKeys();

    E.on(type => {
      paintDrift();
      if (type === 'timerEnd') paintDrift();
      if (type === 'change' && view === 'tonight') renderTonight();
    });
    $('npPlay').addEventListener('click', () => E.toggle());
    $('dimBtn').addEventListener('click', () => Dim.show());

    paintDrift();
    tickClock(); setInterval(tickClock, 5000);
    window.addEventListener('hashchange', route);
    route();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
