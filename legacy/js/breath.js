/* 枕月 · breath — paced breathing. The moon in the sky is the breathing body. */
(function () {
  'use strict';

  const MODES = [
    { id: '478',  name: '4·7·8 安神', en: 'relaxing breath', short: '4·7·8',
      desc: '吸四拍，停七拍，呼八拍。漫长的呼气会轻轻按下心跳的速度，适合思绪纷飞的夜。',
      phases: [['in', 4], ['hold', 7], ['out', 8]] },
    { id: 'coh',  name: '共振呼吸', en: 'coherent breath', short: '5.5·5.5',
      desc: '每分钟约五次半的呼吸，吸与呼一样长。像钟摆，让身体回到自己的节律。',
      phases: [['in', 5.5], ['out', 5.5]] },
    { id: 'box',  name: '方息', en: 'box breath', short: '4·4·4·4',
      desc: '吸、停、呼、空，各四拍，像沿着一间方屋的四壁慢慢走。给警觉的心一个可以依靠的形状。',
      phases: [['in', 4], ['hold', 4], ['out', 4], ['rest', 4]] },
    { id: 'sigh', name: '叹息', en: 'physiological sigh', short: '2+1·6',
      desc: '吸一口，再补一小口，然后长长地叹出去。这是身体自带的放松开关，最适合紧绷的肩与下颌。',
      phases: [['in', 2], ['in2', 1], ['out', 6]] },
    { id: 'tide', name: '潮汐', en: 'long exhale', short: '4·6',
      desc: '吸四拍，呼六拍。呼气比吸气长一点点，像潮水退得总比来得慢。',
      phases: [['in', 4], ['out', 6]] }
  ];

  const WORDS = {
    in:   ['吸', '让气息慢慢涨潮'],
    in2:  ['再吸', '补一小口，到最满处'],
    hold: ['停', '在高处，停一停'],
    out:  ['呼', '像潮水退回远方'],
    rest: ['空', '在低处，歇一歇']
  };

  let el = {}, mode = MODES[0], minutes = 5, tone = true;
  let active = false, paused = false, finished = false;
  let phaseIdx = 0, phaseStart = 0, sessionStart = 0, pausedAt = 0, pausedTotal = 0;
  let level = 0, from = 0, to = 0, cycles = 0, raf = 0;
  const hooks = { onCycle: null, onComplete: null, onState: null };

  function init(elements, h) { el = elements; Object.assign(hooks, h || {}); setRing(0); }

  function setMode(id) {
    const m = MODES.find(x => x.id === id); if (!m) return;
    mode = m;
    if (active) { stop(true); }
    hooks.onState && hooks.onState();
  }
  function setMinutes(m) { minutes = m; }
  function setTone(v) { tone = !!v; }

  const ease = x => .5 - .5 * Math.cos(Math.PI * x);

  function enterPhase(i, now, silent) {
    phaseIdx = i % mode.phases.length;
    if (phaseIdx === 0 && i !== 0) {
      cycles++; hooks.onCycle && hooks.onCycle(cycles);
    }
    phaseStart = now;
    const [kind, dur] = mode.phases[phaseIdx];
    from = level;
    const next = mode.phases[(phaseIdx + 1) % mode.phases.length][0];
    to = kind === 'in' ? (next === 'in2' ? .78 : 1) : kind === 'in2' ? 1 : kind === 'out' ? 0 : level;
    const w = WORDS[kind];
    el.word.textContent = w[0];
    el.sub.textContent = w[1] + ' · ' + dur + ' 秒';
    el.word.dataset.kind = kind;
    el.word.style.setProperty('--dur', dur + 's');
    el.word.classList.remove('pulse'); void el.word.offsetWidth; el.word.classList.add('pulse');
    if (!silent) {
      if (tone && kind !== 'rest') { try { Engine.cue(kind === 'in2' ? 'in' : kind, dur); } catch (e) {} }
      if (kind === 'out') Scene.ripple();
    }
  }

  function start() {
    if (active && paused) return resume();
    if (active) return;
    try { Engine.ensure(); } catch (e) {}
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
    el.word.textContent = '歇';
    el.sub.textContent = '轻触月亮，继续';
    Scene.setBreath(level, 0);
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

  function toggle() { if (!active || finished) start(); else if (paused) resume(); else pause(); }

  function stop(silent) {
    active = false; paused = false;
    cancelAnimationFrame(raf);
    level = 0;
    Scene.setBreath(null);
    el.stage.classList.remove('on', 'paused');
    setRing(0);
    if (!silent || !finished) {
      el.word.textContent = '轻触月亮';
      el.sub.textContent = '开始一段呼吸';
      el.count.textContent = '';
    }
    hooks.onState && hooks.onState();
  }

  function complete() {
    finished = true; active = false;
    cancelAnimationFrame(raf);
    Scene.setBreath(null);
    el.stage.classList.remove('on', 'paused'); el.stage.classList.add('done');
    el.word.textContent = '好了';
    el.sub.textContent = '带着这份松弛，回到夜里';
    el.count.textContent = '共 ' + cycles + ' 息';
    setRing(1);
    hooks.onComplete && hooks.onComplete(cycles);
    hooks.onState && hooks.onState();
  }

  function setRing(p) {
    if (!el.ring) return;
    const C = 2 * Math.PI * 96;
    el.ring.style.strokeDasharray = C;
    el.ring.style.strokeDashoffset = C * (1 - p);
  }

  function loop() {
    raf = requestAnimationFrame(loop);
    const now = performance.now();
    let guard = 0;
    while (guard++ < 40) {
      const dur = mode.phases[phaseIdx][1] * 1000;
      if (now - phaseStart < dur) break;
      level = to;
      const sessionMs = now - sessionStart - pausedTotal;
      if (phaseIdx === mode.phases.length - 1 && sessionMs >= minutes * 60000) { cycles++; complete(); return; }
      enterPhase(phaseIdx + 1, phaseStart + dur, now - (phaseStart + dur) > 600);
    }
    const [kind, d] = mode.phases[phaseIdx];
    const p = Math.min(1, (now - phaseStart) / (d * 1000));
    level = from + (to - from) * ease(p);
    Scene.setBreath(level, kind === 'in' || kind === 'in2' ? 1 : kind === 'out' ? -1 : 0);
    const sessionMs = now - sessionStart - pausedTotal;
    const total = minutes * 60000;
    setRing(Math.min(1, sessionMs / total));
    const left = Math.max(0, total - sessionMs) / 1000;
    el.count.textContent = '第 ' + (cycles + 1) + ' 息 · 余 ' + Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0');
  }

  window.Breath = {
    MODES, init, setMode, setMinutes, setTone, start, pause, stop, toggle,
    get mode() { return mode; },
    get active() { return active && !paused; },
    get cycles() { return cycles; }
  };
})();
