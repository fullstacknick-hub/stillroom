/* 枕月 · app — the thread that ties dusk to morning */
(function () {
  'use strict';
  const S = Store, $ = id => document.getElementById(id);
  const VIEWS = ['home', 'know', 'drift', 'reflect', 'close'];
  let view = null, driftMode = 'sound', everPlayed = false;
  const mqDesk = window.matchMedia('(min-width: 1000px)');

  /* ---------------- tonight's state ---------------- */
  function tonight() {
    let t = S.read('tonight', null);
    if (!t || t.night !== S.nightOf()) { t = { night: S.nightOf(), listened: 0, breaths: 0, preset: null, closedAt: null }; S.write('tonight', t); }
    return t;
  }
  function patchTonight(p) { const t = Object.assign(tonight(), p); S.write('tonight', t); return t; }

  /* ---------------- toast ---------------- */
  let toastT = 0;
  function toast(msg) {
    const el = $('toast'); el.textContent = msg; el.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2800);
  }

  /* ---------------- clock ---------------- */
  const SHICHEN = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  function tickClock() {
    const d = new Date();
    $('clockTime').textContent = S.pad(d.getHours()) + ':' + S.pad(d.getMinutes());
    $('clockHour').textContent = SHICHEN[Math.floor(((d.getHours() + 1) % 24) / 2)] + '时';
  }

  /* ---------------- router ---------------- */
  function route() {
    const v = (location.hash || '#home').slice(1);
    show(VIEWS.includes(v) ? v : 'home');
  }
  function show(v) {
    if (v === view) return;
    const prev = view && document.querySelector(`.view[data-view="${view}"]`);
    const next = document.querySelector(`.view[data-view="${v}"]`);
    view = v;
    document.body.dataset.view = v;
    document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === v));
    if (v === 'home') renderHome();
    if (v === 'reflect') Journal.render();
    if (v === 'close') renderClose();
    const enter = () => {
      next.classList.add('on');
      requestAnimationFrame(() => next.classList.add('in'));
      window.scrollTo(0, 0);
      updateAnchor();
    };
    Scene.setView(v);
    if (prev) {
      prev.classList.remove('in');
      setTimeout(() => { prev.classList.remove('on'); enter(); }, 420);
    } else enter();
    paintTidebar();
  }
  function go(v) { if (location.hash !== '#' + v) location.hash = v; else show(v); }

  function updateAnchor() {
    const breathVisible = view === 'drift' && (mqDesk.matches || driftMode === 'breath');
    Scene.anchorTo(breathVisible ? $('breathStage') : null);
  }

  /* ---------------- home ---------------- */
  function renderHome() {
    const d = new Date(), h = d.getHours(), mth = d.getMonth() + 1;
    const season = mth <= 2 || mth === 12 ? '冬' : mth <= 5 ? '春' : mth <= 8 ? '夏' : '秋';
    const part = h >= 5 && h < 11 ? '晨' : h < 17 && h >= 11 ? '日' : '夜';
    $('homeEyebrow').textContent = season + part + ' · ' + S.cnDate(d);
    let g, sub;
    if (h >= 5 && h < 11) { g = '早安'; sub = '晨光落在被角。趁梦还温，记下昨夜。'; }
    else if (h >= 11 && h < 17) { g = '日安'; sub = '白昼还长，夜晚在远处等你，不必着急。'; }
    else if (h >= 17 && h < 20) { g = '黄昏了'; sub = '天色正在变软，可以开始把脚步放慢。'; }
    else if (h >= 20 && h < 23) { g = '入夜了'; sub = '把白昼轻轻折好，这里只有一段慢下来的路。'; }
    else { g = '夜深了'; sub = '别再赶路了。听一会儿雨，或者只是呼吸。'; }
    $('homeGreeting').textContent = g; $('homeSub').textContent = sub;

    const arche = S.read('archetype', null), T = arche && Quiz.TYPES[arche.type];
    const t = tonight(), last = Journal.lastNight();
    const lines = [];
    const morning = h >= 5 && h < 12;
    if (t.closedAt && !morning) {
      const c = new Date(t.closedAt);
      lines.push(`<p class="hs-line hs-quiet">今夜已于 <b>${S.pad(c.getHours())}:${S.pad(c.getMinutes())}</b> 安放。剩下的，交给睡眠。</p>`);
    }
    if (morning && !last) lines.push(`<a class="hs-line hs-call" href="#reflect">${Journal.moon(0, 22)}<span>昨夜睡得如何？为它留一枚月亮</span><i>→</i></a>`);
    if (last) lines.push(`<p class="hs-line">${Journal.moon(last.quality, 22)}<span>昨夜 · ${S.fmtDur(last.hours)} · ${Journal.QUALITY[last.quality]}${last.moods && last.moods.length ? ' · ' + last.moods.slice(0, 2).join('、') : ''}</span></p>`);
    if (Engine.playing) {
      const p = Engine.PRESETS.find(x => x.id === Engine.presetId);
      lines.push(`<a class="hs-line" href="#drift"><span class="hs-wave"></span><span>夜声正在流淌${p ? '：' + p.name : ''}</span><i>→</i></a>`);
    }
    if (T) {
      lines.push(`<div class="hs-arche"><span class="hs-glyph">${T.glyph}</span><div><span class="micro">你的夜之形</span><b>${T.name}</b><button class="btn btn-moon sm" id="homeRitual"><span>开始今夜的仪式</span><em>ritual</em></button></div></div>`);
    } else {
      lines.push(`<div class="hs-arche empty"><span class="hs-glyph">?</span><div><span class="micro">你的夜之形</span><b>尚未相识</b><a class="btn btn-moon sm" href="#know"><span>六个问题，认出它</span><em>begin</em></a></div></div>`);
    }
    $('homeState').innerHTML = lines.join('');
    const r = $('homeRitual'); if (r) r.onclick = () => beginRitual(arche.type);

    $('rpKnow').textContent = T ? '你是「' + T.glyph + '」· ' + T.name : '六个问题，认出你的夜';
    const st = Journal.streak();
    $('rpReflect').textContent = st ? '已连续记录 ' + st + ' 夜' : '为每一夜留一枚月亮';

    const WD = ['日', '一', '二', '三', '四', '五', '六'];
    $('weekMoons').innerHTML = Journal.week().map(n => `<a href="#reflect" data-d="${n.date}" class="wm ${n.e ? 'has' : ''}" title="${S.cnDate(n.d)}${n.e ? ' · ' + S.fmtDur(n.e.hours) : ''}">${Journal.moon(n.e ? n.e.quality : 0, 26)}<span>${WD[n.d.getDay()]}</span></a>`).join('');
    $('weekMoons').onclick = e => { const a = e.target.closest('.wm'); if (a) { e.preventDefault(); Journal.select(a.dataset.d); go('reflect'); } };
  }

  /* ---------------- know (quiz) ---------------- */
  let answers = [], qi = 0;
  const CN_OPT = ['壹', '贰', '叁', '肆', '伍'];
  function knowPane(id) {
    ['knowIntro', 'knowQuiz', 'knowResult'].forEach(p => $(p).classList.toggle('hidden', p !== id));
    const pane = $(id); pane.classList.remove('fadein'); void pane.offsetWidth; pane.classList.add('fadein');
    window.scrollTo(0, 0);
  }
  function startQuiz() { answers = new Array(Quiz.QUESTIONS.length).fill(null); qi = 0; knowPane('knowQuiz'); renderQ(); }
  function renderQ() {
    const Q = Quiz.QUESTIONS[qi];
    $('quizCount').textContent = (qi + 1) + ' / ' + Quiz.QUESTIONS.length;
    $('quizProgress').innerHTML = Quiz.QUESTIONS.map((_, i) => `<i class="${i < qi ? 'done' : i === qi ? 'now' : ''}"></i>`).join('');
    $('quizBack').style.visibility = qi ? 'visible' : 'hidden';
    const q = $('quizQ'); q.textContent = Q.q;
    $('quizHint').textContent = Q.hint || '';
    $('quizOpts').innerHTML = Q.opts.map((o, i) => `<button role="radio" aria-checked="${answers[qi] === i}" class="opt ${answers[qi] === i ? 'on' : ''}" data-i="${i}" style="--d:${i * 70}ms"><span class="opt-n">${CN_OPT[i]}</span><span class="opt-t">${o[0]}</span></button>`).join('');
    const box = $('knowQuiz'); box.classList.remove('qswap'); void box.offsetWidth; box.classList.add('qswap');
  }
  function answer(i) {
    answers[qi] = i;
    $('quizOpts').querySelectorAll('.opt').forEach(b => { const on = +b.dataset.i === i; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    $('quizOpts').classList.add('locked');
    setTimeout(() => {
      $('quizOpts').classList.remove('locked');
      if (qi < Quiz.QUESTIONS.length - 1) { qi++; renderQ(); }
      else {
        const r = Quiz.score(answers);
        S.write('archetype', { type: r.type, at: Date.now(), scores: r.scores });
        renderResult(r.type);
      }
    }, 520);
  }
  function renderResult(type) {
    const T = Quiz.TYPES[type];
    $('revealGlyph').textContent = T.glyph;
    $('revealEn').textContent = T.en;
    $('revealName').textContent = T.name;
    $('revealVerse').textContent = T.verse;
    $('revealDesc').textContent = T.desc;
    $('revealInsights').innerHTML = T.insights.map(x => `<li>${x}</li>`).join('');
    $('revealGuide').innerHTML = T.guide.map(x => `<li>${x}</li>`).join('');
    $('rxSound').textContent = Engine.PRESETS.find(p => p.id === T.sound).name;
    $('rxBreath').textContent = Breath.MODES.find(m => m.id === T.breath).name;
    $('rxBegin').onclick = () => beginRitual(type);
    knowPane('knowResult');
    $('quizSeeResult').classList.remove('hidden');
  }
  function beginRitual(type) {
    const T = Quiz.TYPES[type];
    Engine.applyPreset(T.sound);
    if (!Engine.playing) Engine.play();
    selectBreathMode(T.breath);
    setDriftMode('breath');
    go('drift');
    toast('已为你备好「' + Engine.PRESETS.find(p => p.id === T.sound).name + '」与「' + Breath.mode.name + '」');
  }

  /* ---------------- drift: presets + mixer + transport ---------------- */
  function buildPresets() {
    $('presets').innerHTML = Engine.PRESETS.map(p => `<button class="preset" data-p="${p.id}"><b>${p.name}</b><em>${p.en}</em><span>${p.line}</span></button>`).join('');
    $('presets').onclick = e => {
      const b = e.target.closest('.preset'); if (!b) return;
      Engine.applyPreset(b.dataset.p);
      if (!Engine.playing) Engine.play();
      patchTonight({ preset: b.dataset.p });
    };
  }

  function buildMixer() {
    $('mixer').innerHTML = Engine.DEFS.map(d => `
      <div class="reed" data-id="${d.id}">
        <div class="reed-track" role="slider" tabindex="0" aria-label="${d.name} 音量" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
          <i class="reed-fill"></i><b class="reed-bead"></b>
        </div>
        <button class="reed-name" aria-label="开关 ${d.name}"><span class="reed-zh">${d.zh}</span><span class="reed-en">${d.en}</span></button>
      </div>`).join('');
    const remembered = {};
    $('mixer').querySelectorAll('.reed').forEach(reed => {
      const id = reed.dataset.id, track = reed.querySelector('.reed-track');
      const set = v => { Engine.setLevel(id, v); if (v > .005 && !Engine.playing) Engine.play(); };
      bindSlider(track, 'y', set, () => Engine.level(id));
      reed.querySelector('.reed-name').onclick = () => {
        const cur = Engine.level(id);
        if (cur > .005) { remembered[id] = cur; set(0); } else set(remembered[id] || .5);
      };
    });
  }

  /** pointer + keyboard slider; axis 'y' (vertical) or 'x' */
  function bindSlider(el, axis, onSet, getV) {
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
      if (e.key === 'PageUp') n = v + .2; if (e.key === 'PageDown') n = v - .2;
      if (e.key === 'Home') n = 0; if (e.key === 'End') n = 1;
      if (n != null) { e.preventDefault(); onSet(Math.max(0, Math.min(1, n))); }
    });
  }

  function paintDrift() {
    document.querySelectorAll('.preset').forEach(b => b.classList.toggle('on', b.dataset.p === Engine.presetId));
    document.querySelectorAll('.reed').forEach(reed => {
      const v = Engine.level(reed.dataset.id), track = reed.querySelector('.reed-track');
      reed.style.setProperty('--v', v);
      reed.classList.toggle('on', v > .005);
      track.setAttribute('aria-valuenow', Math.round(v * 100));
    });
    const pb = $('playBtn');
    pb.classList.toggle('playing', Engine.playing);
    pb.setAttribute('aria-label', Engine.playing ? '暂停' : '播放');
    document.body.classList.toggle('sounding', Engine.playing);
    const mv = $('masterVol'); mv.style.setProperty('--v', Engine.volume); mv.setAttribute('aria-valuenow', Math.round(Engine.volume * 100));
    const tm = Engine.timer;
    $('timerState').textContent = tm.active ? '余 ' + mmss(tm.remaining) + (tm.remaining < Math.min(120, Math.max(20, tm.total * .2)) ? ' · 渐隐中' : '') : '未设定';
    if (!tm.active) document.querySelectorAll('#timerChips button').forEach(b => b.classList.toggle('on', b.dataset.min === '0'));
  }
  const mmss = s => Math.floor(s / 60) + ':' + S.pad(Math.floor(s % 60));

  function paintTidebar() {
    const active = Engine.activeLayers();
    const show = everPlayed && active.length && view !== 'drift' && view !== 'close';
    $('tidebar').classList.toggle('on', !!show);
    $('tidebar').classList.toggle('playing', Engine.playing);
    $('tbPlay').setAttribute('aria-label', Engine.playing ? '暂停' : '播放');
    $('tbDots').innerHTML = active.map(d => `<i title="${d.name}">${d.zh}</i>`).join('');
    const p = Engine.PRESETS.find(x => x.id === Engine.presetId);
    $('tbName').textContent = (p ? p.name : '自调夜声') + (Engine.playing ? '' : ' · 已暂停');
    $('tbTimer').textContent = Engine.timer.active ? mmss(Engine.timer.remaining) : '';
  }

  function onTimerEnd() {
    patchTonight({ listened: Math.round(Engine.playedSeconds) });
    toast('声音已随定时，渐渐隐去');
    if (!document.body.classList.contains('veiled')) go('close');
    else $('veilSub').textContent = '声音已隐去。晚安。';
  }

  /* ---------------- drift: breath ---------------- */
  function buildBreath() {
    $('breathModes').innerHTML = Breath.MODES.map(m => `<button role="radio" data-m="${m.id}" aria-checked="false"><b>${m.name}</b><em>${m.short}</em></button>`).join('');
    $('breathModes').onclick = e => { const b = e.target.closest('button'); if (b) selectBreathMode(b.dataset.m); };
    Breath.init({ stage: $('breathStage'), word: $('breathWord'), sub: $('breathSub'), count: $('breathCount'), ring: $('brProg') }, {
      onCycle: () => { const t = tonight(); patchTonight({ breaths: t.breaths + 1 }); },
      onComplete: n => toast('一段呼吸完成了 · 共 ' + n + ' 息'),
      onState: () => document.body.classList.toggle('breathing', Breath.active)
    });
    $('breathToggle').onclick = () => Breath.toggle();
    $('breathLen').onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      $('breathLen').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      Breath.setMinutes(+b.dataset.min);
    };
    $('breathTone').onchange = e => { Breath.setTone(e.target.checked); S.write('prefs', Object.assign(S.read('prefs', {}), { tone: e.target.checked })); };
    const prefs = S.read('prefs', {});
    if (prefs.tone === false) { $('breathTone').checked = false; Breath.setTone(false); }
    selectBreathMode(prefs.breath || '478');
  }
  function selectBreathMode(id) {
    Breath.setMode(id);
    $('breathModes').querySelectorAll('button').forEach(b => { const on = b.dataset.m === id; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    $('breathDesc').textContent = Breath.mode.desc;
    S.write('prefs', Object.assign(S.read('prefs', {}), { breath: id }));
  }
  function setDriftMode(m) {
    driftMode = m;
    document.body.dataset.drift = m;
    document.querySelectorAll('.drift-switch [data-mode]').forEach(b => b.setAttribute('aria-selected', b.dataset.mode === m));
    updateAnchor();
  }

  /* ---------------- close ritual ---------------- */
  const CLOSE_VERSES = [
    '月亮替你守着窗。剩下的，交给睡眠。',
    '今天已经足够了。明天，会自己来。',
    '把最后一个念头放在枕边，它会等你醒来。',
    '夜很长，你不必醒着陪它。'
  ];
  function renderClose() {
    const listened = Math.round(Engine.playedSeconds);
    const t = patchTonight({ closedAt: Date.now(), listened: Math.max(tonight().listened, listened) });
    const d = new Date();
    S.write('prefs', Object.assign(S.read('prefs', {}), { lastBed: S.pad(d.getHours()) + ':' + S.pad(Math.floor(d.getMinutes() / 5) * 5) }));
    const arche = S.read('archetype', null), T = arche && Quiz.TYPES[arche.type];
    const p = Engine.PRESETS.find(x => x.id === Engine.presetId);
    const mins = Math.round(t.listened / 60);
    $('closeVerse').textContent = (T ? T.verse + ' ' : '') + CLOSE_VERSES[Math.floor(Math.random() * CLOSE_VERSES.length)];
    $('closeSum').innerHTML = `
      <div><dt>聆听</dt><dd>${mins ? mins + ' 分钟' : '片刻'}</dd></div>
      <div><dt>呼吸</dt><dd>${t.breaths} 息</dd></div>
      <div><dt>声景</dt><dd>${Engine.activeLayers().length ? (p ? p.name : '自调夜声') : '静默'}</dd></div>
      <div><dt>安放于</dt><dd>${S.pad(d.getHours())}:${S.pad(d.getMinutes())}</dd></div>`;
    if (Breath.active) Breath.pause();
  }
  function lightsOut() {
    document.body.classList.add('veiled');
    $('veil').setAttribute('aria-hidden', 'false');
    const tm = Engine.timer;
    $('veilSub').textContent = Engine.playing ? (tm.active ? '夜声将在 ' + Math.ceil(tm.remaining / 60) + ' 分钟内渐隐 · 轻触回到灯下' : '夜声会一直陪着你 · 轻触回到灯下') : '轻触任意处，回到灯下';
  }
  function wake() {
    document.body.classList.remove('veiled');
    $('veil').setAttribute('aria-hidden', 'true');
    go('home');
  }

  /* ---------------- boot ---------------- */
  function boot() {
    Scene.init($('scene'));
    tickClock(); setInterval(tickClock, 15000);
    tonight();

    buildPresets(); buildMixer(); buildBreath();
    Journal.init(msg => { toast(msg); if (view === 'home') renderHome(); });

    bindSlider($('masterVol'), 'x', v => Engine.setVolume(v), () => Engine.volume);
    $('playBtn').onclick = () => Engine.toggle();
    $('tbPlay').onclick = () => Engine.toggle();
    $('timerChips').onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      document.querySelectorAll('#timerChips button').forEach(x => x.classList.toggle('on', x === b));
      const min = +b.dataset.min;
      Engine.setTimer(min, onTimerEnd);
      if (min && !Engine.playing) Engine.play();
      if (min) toast(min + ' 分钟后，夜声会慢慢隐去');
    };
    document.querySelectorAll('.drift-switch [data-mode]').forEach(b => b.onclick = () => setDriftMode(b.dataset.mode));
    setDriftMode('sound');
    $('endNight').onclick = () => go('close');

    $('quizStart').onclick = startQuiz;
    $('quizRetake').onclick = startQuiz;
    $('quizBack').onclick = () => { if (qi > 0) { qi--; renderQ(); } };
    $('quizOpts').onclick = e => { const b = e.target.closest('.opt'); if (b && !$('quizOpts').classList.contains('locked')) answer(+b.dataset.i); };
    const arche = S.read('archetype', null);
    if (arche && Quiz.TYPES[arche.type]) {
      $('quizSeeResult').classList.remove('hidden');
      $('quizSeeResult').onclick = () => renderResult(S.read('archetype').type);
    }

    $('lightsOut').onclick = lightsOut;
    $('veil').onclick = wake;
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && document.body.classList.contains('veiled')) wake();
      if (e.code === 'Space' && view === 'drift' && !/INPUT|TEXTAREA|BUTTON|SELECT/.test(document.activeElement.tagName) && !document.activeElement.getAttribute('role')) { e.preventDefault(); Engine.toggle(); }
    });

    Engine.on(type => {
      if (Engine.playing) everPlayed = true;
      paintDrift(); paintTidebar();
      if (type === 'change' && view === 'home') renderHome();
    });
    // persist listening time every so often
    setInterval(() => { if (Engine.playing) patchTonight({ listened: Math.max(tonight().listened, Math.round(Engine.playedSeconds)) }); }, 10000);
    // carry over tonight's listening across reloads
    Engine.playedSeconds = tonight().listened || 0;

    mqDesk.addEventListener ? mqDesk.addEventListener('change', updateAnchor) : mqDesk.addListener(updateAnchor);
    window.addEventListener('resize', () => Scene.refresh());
    window.addEventListener('hashchange', route);
    paintDrift();
    route();
    requestAnimationFrame(() => document.body.classList.add('ready'));
  }

  window.App = { go, toast, tonight };
  document.addEventListener('DOMContentLoaded', boot);
})();
