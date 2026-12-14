/* Stillroom · breath — a paced breathing instrument.
   Timing is driven by performance.now(), never by counting frames or intervals,
   so it does not drift. If the tab is backgrounded, the loop catches up through the
   phases it missed (silently) and lands exactly where the clock says it should be. */
(function () {
  'use strict';

  const MODES = [
    { id: '478',  name: '4-7-8',       short: '4 · 7 · 8',
      desc: 'In for four, hold for seven, out for eight. The long exhale slows the heart rate. Good for a busy mind.',
      phases: [['in', 4], ['hold', 7], ['out', 8]] },
    { id: 'coh',  name: 'Coherent',    short: '5.5 · 5.5',
      desc: 'About five and a half breaths a minute, in and out the same length. Steady and easy to keep up.',
      phases: [['in', 5.5], ['out', 5.5]] },
    { id: 'box',  name: 'Box',         short: '4 · 4 · 4 · 4',
      desc: 'Four counts each: in, hold, out, hold. A simple shape for attention to rest on.',
      phases: [['in', 4], ['hold', 4], ['out', 4], ['rest', 4]] },
    { id: 'sigh', name: 'Sigh',        short: '2+1 · 6',
      desc: 'An inhale, a short top-up, then a long sigh out. Quick relief for tight shoulders and jaw.',
      phases: [['in', 2], ['in2', 1], ['out', 6]] },
    { id: 'tide', name: 'Long exhale', short: '4 · 6',
      desc: 'In for four, out for six. A gentle place to start if the other rhythms feel like work.',
      phases: [['in', 4], ['out', 6]] }
  ];

  const WORDS = {
    in:   ['Breathe in',  'Slowly, through the nose'],
    in2:  ['A little more', 'Top up the breath'],
    hold: ['Hold',        'Soft, no strain'],
    out:  ['Breathe out', 'Long and unhurried'],
    rest: ['Rest',        'Empty, and settle']
  };

  const C = 2 * Math.PI * 156; // progress ring circumference (viewBox units)
  let el = {}, mode = MODES[0], minutes = 5, tone = true;
  let active = false, paused = false, finished = false;
  let phaseIdx = 0, phaseStart = 0, sessionStart = 0, pausedAt = 0, pausedTotal = 0;
  let level = 0, from = 0, to = 0, cycles = 0, raf = 0, lastNum = '';
  const hooks = { onState: null, onComplete: null };

  const ease = x => .5 - .5 * Math.cos(Math.PI * x);
  const cycleLen = m => m.phases.reduce((a, p) => a + p[1], 0);

  function init(elements, h) { el = elements; Object.assign(hooks, h || {}); drawTicks(); idle(); }

  function drawTicks() {
    if (!el.ticks) return;
    const total = cycleLen(mode); let acc = 0, s = '';
    mode.phases.forEach(([, d]) => {
      const a = acc / total * Math.PI * 2 - Math.PI / 2;
      const x1 = 160 + Math.cos(a) * 112, y1 = 160 + Math.sin(a) * 112, x2 = 160 + Math.cos(a) * 124, y2 = 160 + Math.sin(a) * 124;
      s += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
      acc += d;
    });
    s += '<circle id="bDot" r="4" cx="160" cy="42" fill="#ECE7DD"/>';
    el.ticks.innerHTML = s;
    el.dot = el.ticks.querySelector('#bDot');
  }

  function setMode(id) {
    const m = MODES.find(x => x.id === id); if (!m) return;
    const wasRunning = active && !paused;
    if (active) stop(true);
    mode = m; drawTicks();
    if (wasRunning) start();
    hooks.onState && hooks.onState();
  }
  function setMinutes(m) { minutes = m; if (!active) idle(); }
  function setTone(v) { tone = !!v; }

  function idle() {
    level = 0; render(0, 0, 0);
    el.word.textContent = finished ? 'Done' : 'Ready';
    el.num.textContent = '';
    el.sub.textContent = finished ? 'Let the breath do what it wants now' : 'Press start when you’re settled';
    el.meta.textContent = finished ? cycles + ' breaths · ' + minutes + ' min' : mode.short + '  ·  ' + (60 / cycleLen(mode)).toFixed(1) + ' breaths/min  ·  ' + minutes + ' min';
    setProg(finished ? 1 : 0);
  }

  function enterPhase(i, at, silent) {
    phaseIdx = i % mode.phases.length;
    if (phaseIdx === 0 && i !== 0) cycles++;
    phaseStart = at;
    const [kind, dur] = mode.phases[phaseIdx];
    const next = mode.phases[(phaseIdx + 1) % mode.phases.length][0];
    from = level;
    to = kind === 'in' ? (next === 'in2' ? .8 : 1) : kind === 'in2' ? 1 : kind === 'out' ? 0 : level;
    el.word.textContent = WORDS[kind][0];
    el.sub.textContent = WORDS[kind][1];
    lastNum = '';
    if (!silent && tone && kind !== 'rest') { try { Engine.cue(kind === 'in2' ? 'in' : kind, dur); } catch (e) { /* audio unavailable */ } }
  }

  function start() {
    if (active && paused) return resume();
    if (active) return;
    try { Engine.ensure(); } catch (e) { /* audio unavailable */ }
    active = true; paused = false; finished = false; cycles = 0; level = 0; pausedTotal = 0;
    const now = performance.now();
    sessionStart = now;
    el.stage.classList.add('on'); el.stage.classList.remove('paused', 'done');
    enterPhase(0, now);
    loop();
    hooks.onState && hooks.onState();
  }

  function pause() {
    if (!active || paused) return;
    paused = true; pausedAt = performance.now();
    cancelAnimationFrame(raf);
    el.stage.classList.add('paused');
    el.word.textContent = 'Paused';
    el.num.textContent = '';
    el.sub.textContent = 'Resume when you’re ready';
    Atmosphere.setBreath(0, false);
    hooks.onState && hooks.onState();
  }

  function resume() {
    const gap = performance.now() - pausedAt;
    pausedTotal += gap; phaseStart += gap;
    paused = false;
    el.stage.classList.remove('paused');
    const kind = mode.phases[phaseIdx][0];
    el.word.textContent = WORDS[kind][0];
    el.sub.textContent = WORDS[kind][1];
    loop();
    hooks.onState && hooks.onState();
  }

  function toggle() { if (!active) start(); else if (paused) resume(); else pause(); }

  function stop(silent) {
    active = false; paused = false;
    cancelAnimationFrame(raf);
    Atmosphere.setBreath(0, false);
    el.stage.classList.remove('on', 'paused');
    if (!silent) finished = false;
    idle();
    hooks.onState && hooks.onState();
  }

  function complete() {
    finished = true; active = false;
    cancelAnimationFrame(raf);
    Atmosphere.setBreath(0, false);
    el.stage.classList.remove('on', 'paused'); el.stage.classList.add('done');
    idle();
    hooks.onComplete && hooks.onComplete(cycles);
    hooks.onState && hooks.onState();
  }

  function setProg(p) { if (el.prog) el.prog.style.strokeDashoffset = (C * (1 - p)).toFixed(1); }

  function render(lv, cycleP, sessionP) {
    el.halo.style.setProperty('--s', (.42 + .58 * lv).toFixed(4));
    el.halo.style.setProperty('--o', (.5 + .45 * lv).toFixed(3));
    if (el.dot) {
      const a = cycleP * Math.PI * 2 - Math.PI / 2;
      el.dot.setAttribute('cx', (160 + Math.cos(a) * 118).toFixed(2));
      el.dot.setAttribute('cy', (160 + Math.sin(a) * 118).toFixed(2));
    }
    setProg(sessionP);
  }

  function loop() {
    raf = requestAnimationFrame(loop);
    const now = performance.now();
    let guard = 0;
    while (guard++ < 64) {
      const dur = mode.phases[phaseIdx][1] * 1000;
      if (now - phaseStart < dur) break;
      level = to;
      const sessionMs = (phaseStart + dur) - sessionStart - pausedTotal;
      if (phaseIdx === mode.phases.length - 1 && sessionMs >= minutes * 60000) { cycles++; complete(); return; }
      // the boundary is phaseStart + dur exactly, not "now": no accumulated drift
      enterPhase(phaseIdx + 1, phaseStart + dur, now - (phaseStart + dur) > 600);
    }
    const [, d] = mode.phases[phaseIdx];
    const elapsed = now - phaseStart;
    const p = Math.min(1, elapsed / (d * 1000));
    level = from + (to - from) * ease(p);

    let before = 0; for (let i = 0; i < phaseIdx; i++) before += mode.phases[i][1];
    const cycleP = (before + elapsed / 1000) / cycleLen(mode);
    const sessionMs = now - sessionStart - pausedTotal, total = minutes * 60000;
    render(level, cycleP, Math.min(1, sessionMs / total));
    Atmosphere.setBreath(level, true);

    const num = String(Math.max(1, Math.ceil(d - elapsed / 1000)));
    if (num !== lastNum) { el.num.textContent = num; lastNum = num; }
    const left = Math.max(0, total - sessionMs) / 1000;
    el.meta.textContent = 'Breath ' + String(cycles + 1).padStart(2, '0') + '  ·  ' + Store.mmss(left) + ' left';
  }

  window.Breath = {
    MODES, init, setMode, setMinutes, setTone, start, pause, stop, toggle,
    get mode() { return mode; },
    get minutes() { return minutes; },
    get running() { return active && !paused; },
    get active() { return active; },
    get paused() { return paused; },
    get cycles() { return cycles; },
    /* test hook: the scheduled boundary of the current phase vs. the clock */
    debug: () => ({ phaseIdx, phaseStart, now: performance.now(), sessionStart, pausedTotal })
  };
})();
