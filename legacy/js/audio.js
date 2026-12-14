/* 枕月 · audio — everything you hear is synthesized live with the Web Audio API.
   No files, no network. Graph:
   layers ─► fade (sleep-timer) ─► volume (user) ─► play (pause ramp) ─► compressor ─► out
   breath cues ───────────────────────────────────────────────────────► compressor        */
(function () {
  'use strict';

  const DEFS = [
    { id: 'rain',     zh: '雨', en: 'rain',     name: '檐雨', norm: 1.3 },
    { id: 'waves',    zh: '潮', en: 'tide',     name: '夜潮', norm: .7 },
    { id: 'wind',     zh: '风', en: 'wind',     name: '松风', norm: 1.9 },
    { id: 'stream',   zh: '溪', en: 'brook',    name: '山溪', norm: 2.4 },
    { id: 'fire',     zh: '火', en: 'hearth',   name: '炉火', norm: 1.3 },
    { id: 'crickets', zh: '虫', en: 'crickets', name: '秋虫', norm: 2.6 },
    { id: 'bowl',     zh: '钵', en: 'bowl',     name: '颂钵', norm: .5 },
    { id: 'deep',     zh: '褐', en: 'brown',    name: '褐噪', norm: .7 }
  ];

  const PRESETS = [
    { id: 'eave',   name: '檐下听雨', en: 'rain under the eaves', line: '雨把世界，缩成一间小屋', mix: { rain: .75, wind: .18, bowl: .14 } },
    { id: 'sea',    name: '夜海',     en: 'night sea',            line: '潮水替你数着呼吸',       mix: { waves: .8, wind: .22, deep: .2 } },
    { id: 'hearth', name: '山居炉边', en: 'mountain hearth',      line: '火光一明一暗，像慢下来的心跳', mix: { fire: .72, wind: .28, crickets: .14 } },
    { id: 'brook',  name: '林间溪',   en: 'forest brook',         line: '水声不急，只是一直都在', mix: { stream: .62, crickets: .3, wind: .14 } },
    { id: 'cocoon', name: '褐色之茧', en: 'brown cocoon',         line: '把杂音裹进一层柔软的暗', mix: { deep: .8, rain: .2 } },
    { id: 'summer', name: '夏夜庭院', en: 'summer courtyard',     line: '虫鸣，是夜晚的远方',     mix: { crickets: .55, stream: .26, bowl: .12 } }
  ];

  let ctx = null, comp, playG, volG, fadeG, cueG;
  const buf = {};
  const layers = {};
  DEFS.forEach(d => { layers[d.id] = { def: d, level: 0, gain: null, inst: null, killT: 0 }; });
  let playing = false, volume = .8, presetId = null;
  let teardownT = 0;
  const listeners = [];
  const timer = { total: 0, remaining: 0, active: false, onEnd: null };
  let lastTick = performance.now();
  let playedSeconds = 0;

  /* ---------------- context + buffers ---------------- */
  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.knee.value = 18; comp.ratio.value = 3; comp.attack.value = .02; comp.release.value = .4;
      comp.connect(ctx.destination);
      playG = ctx.createGain(); playG.gain.value = 0; playG.connect(comp);
      volG = ctx.createGain(); volG.gain.value = curve(volume); volG.connect(playG);
      fadeG = ctx.createGain(); fadeG.gain.value = 1; fadeG.connect(volG);
      cueG = ctx.createGain(); cueG.gain.value = .9; cueG.connect(comp);
      makeBuffers();
      DEFS.forEach(d => {
        const g = ctx.createGain(); g.gain.value = 0; g.connect(fadeG); layers[d.id].gain = g;
      });
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const curve = v => v * v;

  function makeBuffers() {
    const sr = ctx.sampleRate;
    buf.white = noise(6, 'white');
    buf.pink = noise(7, 'pink');
    buf.brown = noise(8, 'brown');
    buf.drops = texture(9, (L, R) => {
      const n = Math.round(9 * 34);
      for (let i = 0; i < n; i++) {
        const pos = Math.floor(Math.random() * L.length);
        const f = 1400 + Math.random() * 4200, tau = .004 + Math.random() * .016;
        const amp = (.12 + Math.random() * .5) * (Math.random() < .1 ? 1.8 : 1), pan = Math.random();
        const len = Math.min(Math.floor(tau * 6 * sr), L.length - pos);
        const ph = Math.random() * 6.28;
        for (let k = 0; k < len; k++) {
          const tt = k / sr;
          const s = amp * Math.exp(-tt / tau) * (Math.sin(6.2832 * f * tt * (1 - tt * 4) + ph) * .8 + (Math.random() * 2 - 1) * .2);
          L[pos + k] += s * (1 - pan); R[pos + k] += s * pan;
        }
      }
    });
    buf.crackle = texture(11, (L, R) => {
      let p = 0;
      while (p < L.length) {
        p += Math.floor(sr * (Math.random() < .25 ? .02 + Math.random() * .08 : .15 + Math.random() * .9));
        if (p >= L.length) break;
        const tau = .0006 + Math.random() * .003, amp = .25 + Math.random() * .75, pan = .25 + Math.random() * .5;
        const len = Math.min(Math.floor(tau * 8 * sr), L.length - p);
        for (let k = 0; k < len; k++) {
          const s = amp * Math.exp(-k / sr / tau) * (Math.random() * 2 - 1);
          L[p + k] += s * (1 - pan); R[p + k] += s * pan;
        }
        if (Math.random() < .12) { // a soft wood "pop"
          const f = 120 + Math.random() * 160, len2 = Math.min(Math.floor(.06 * sr), L.length - p);
          for (let k = 0; k < len2; k++) { const s = .35 * Math.exp(-k / sr / .012) * Math.sin(6.2832 * f * k / sr); L[p + k] += s; R[p + k] += s; }
        }
      }
    });
    buf.cricket = texture(12.7, (L, R) => {
      [[4300, .3, .9], [5150, .75, .55], [3900, .5, .35]].forEach(([f, pan, loud]) => {
        let p = Math.floor(Math.random() * sr);
        while (p < L.length - sr) {
          const pulses = 2 + Math.floor(Math.random() * 3);
          for (let q = 0; q < pulses; q++) {
            const start = p + Math.floor(q * .045 * sr), len = Math.floor(.022 * sr);
            for (let k = 0; k < len && start + k < L.length; k++) {
              const env = Math.sin(Math.PI * k / len);
              const s = loud * .3 * env * env * Math.sin(6.2832 * f * k / sr) * (1 + .3 * Math.sin(6.2832 * 60 * k / sr));
              L[start + k] += s * (1 - pan); R[start + k] += s * pan;
            }
          }
          p += Math.floor(sr * (.55 + Math.random() * 1.3));
        }
      });
    });
  }

  function noise(seconds, type) {
    const sr = ctx.sampleRate, len = Math.floor(seconds * sr), fade = Math.floor(sr * .25);
    const b = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const raw = new Float32Array(len + fade);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      for (let i = 0; i < raw.length; i++) {
        const w = Math.random() * 2 - 1;
        if (type === 'white') raw[i] = w * .5;
        else if (type === 'pink') {
          b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852;
          b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898;
          raw[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926;
        } else { last = (last + .02 * w) / 1.02; raw[i] = last * 3.5; }
      }
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = raw[i];
      for (let i = 0; i < fade; i++) { const k = i / fade; d[i] = raw[i] * k + raw[len + i] * (1 - k); } // seamless loop
    }
    return b;
  }

  function texture(seconds, fill) {
    const sr = ctx.sampleRate, len = Math.floor(seconds * sr);
    const b = ctx.createBuffer(2, len, sr);
    fill(b.getChannelData(0), b.getChannelData(1));
    return b;
  }

  /* ---------------- node helpers ---------------- */
  function src(buffer, rate) {
    const s = ctx.createBufferSource(); s.buffer = buffer; s.loop = true;
    if (rate) s.playbackRate.value = rate;
    s.start(ctx.currentTime + .01, Math.random() * buffer.duration * .9);
    return s;
  }
  function bq(type, freq, Q) { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (Q != null) f.Q.value = Q; return f; }
  function gn(v) { const g = ctx.createGain(); g.gain.value = v; return g; }
  function lfo(rate, depth, param, type) {
    const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.value = rate;
    const g = gn(depth); o.connect(g); g.connect(param); o.start(); return o;
  }
  function chain() { for (let i = 0; i < arguments.length - 1; i++) arguments[i].connect(arguments[i + 1]); return arguments[arguments.length - 1]; }

  /* ---------------- layer recipes ---------------- */
  const BUILD = {
    rain(out) {
      const a = src(buf.pink), b = src(buf.brown), c = src(buf.drops, .95 + Math.random() * .1);
      chain(a, bq('highpass', 450), bq('lowpass', 5200), gn(.55), out);
      chain(b, bq('lowpass', 800), gn(.32), out);
      chain(c, bq('highpass', 900), gn(.5), out);
      return [a, b, c];
    },
    waves(out) {
      const a = src(buf.brown), b = src(buf.pink);
      const lp = bq('lowpass', 520, .4), body = gn(.55);
      chain(a, lp, body, out);
      const o1 = lfo(.085, 380, lp.frequency), o2 = lfo(.085, .42, body.gain);
      // foam: brighter hiss that only appears at the crest of each swell
      const foam = gn(0); chain(b, bq('highpass', 1600), bq('lowpass', 6000), foam, out);
      const crest = ctx.createOscillator(); crest.frequency.value = .085;
      const shaper = ctx.createWaveShaper();
      const cv = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 127.5 - 1; cv[i] = Math.pow(Math.max(0, x), 3) * .28; }
      shaper.curve = cv; chain(crest, shaper, foam.gain); crest.start();
      const o3 = lfo(.031, .15, body.gain);
      return [a, b, o1, o2, o3, crest];
    },
    wind(out) {
      const a = src(buf.pink), b = src(buf.white);
      const bp = bq('bandpass', 420, 1.1), g = gn(.7);
      chain(a, bp, g, out);
      const o1 = lfo(.06, 220, bp.frequency), o2 = lfo(.17, 90, bp.frequency), o3 = lfo(.045, .35, g.gain), o4 = lfo(.11, .15, g.gain);
      const whistle = bq('bandpass', 1300, 9), wg = gn(.05); chain(b, whistle, wg, out);
      const o5 = lfo(.07, 260, whistle.frequency), o6 = lfo(.05, .04, wg.gain);
      return [a, b, o1, o2, o3, o4, o5, o6];
    },
    stream(out) {
      const a = src(buf.white), b = src(buf.pink), nodes = [a, b];
      [[650, .9, 3.2], [1150, 1.7, 4], [2100, 2.6, 5], [3300, 3.9, 6]].forEach(([f, r, Q], i) => {
        const f1 = bq('bandpass', f, Q), g = gn(.33 - i * .05);
        chain(a, f1, g, out);
        nodes.push(lfo(r, f * .35, f1.frequency), lfo(r * 1.618, f * .18, f1.frequency), lfo(r * .73, .12, g.gain));
      });
      chain(b, bq('lowpass', 700), gn(.25), out);
      return nodes;
    },
    fire(out) {
      const a = src(buf.brown), c = src(buf.crackle);
      const roar = gn(.5); chain(a, bq('lowpass', 320), roar, out);
      const o1 = lfo(.7, .12, roar.gain), o2 = lfo(1.9, .07, roar.gain);
      chain(c, bq('highpass', 700), bq('lowpass', 7000), gn(.85), out);
      return [a, c, o1, o2];
    },
    crickets(out) {
      const c = src(buf.cricket), a = src(buf.pink);
      chain(c, bq('bandpass', 4600, .7), gn(.9), out);
      chain(a, bq('highpass', 3500), gn(.035), out);
      return [c, a];
    },
    bowl(out) {
      const nodes = [], lp = bq('lowpass', 1100), dg = gn(.5); chain(lp, dg, out);
      [[110, .22], [110.7, .18], [165.4, .12], [220.3, .07], [331, .03]].forEach(([f, v]) => {
        const o = ctx.createOscillator(); o.frequency.value = f; const g = gn(v);
        chain(o, g, lp); o.start(); nodes.push(o, lfo(.05 + Math.random() * .08, v * .5, g.gain));
      });
      let alive = true, tid = 0;
      const strike = () => {
        if (!alive) return;
        const t0 = ctx.currentTime + .05, base = [196, 220, 246.9, 293.7][Math.floor(Math.random() * 4)];
        const sg = gn(0); sg.connect(out);
        sg.gain.setValueAtTime(0, t0); sg.gain.linearRampToValueAtTime(.32, t0 + .03); sg.gain.exponentialRampToValueAtTime(.0008, t0 + 11);
        [[1, 1], [2.71, .45], [5.15, .18], [8.4, .07]].forEach(([m, v]) => {
          [0, 1.6].forEach(det => {
            const o = ctx.createOscillator(); o.frequency.value = base * m + det;
            const g = gn(v * .5); chain(o, g, sg); o.start(t0); o.stop(t0 + 11.5);
          });
        });
        tid = setTimeout(strike, 16000 + Math.random() * 18000);
      };
      tid = setTimeout(strike, 2500);
      nodes.push({ stop() { alive = false; clearTimeout(tid); } });
      return nodes;
    },
    deep(out) {
      const a = src(buf.brown); const g = gn(.9);
      chain(a, bq('lowpass', 360, .5), g, out);
      return [a, lfo(.04, .12, g.gain)];
    }
  };

  /* ---------------- layer lifecycle ---------------- */
  function startLayer(L) {
    if (L.inst || !ctx) return;
    const bus = gn(1); bus.connect(L.gain);
    L.inst = { bus, nodes: BUILD[L.def.id](bus) };
  }
  function stopLayer(L) {
    if (!L.inst) return;
    L.inst.nodes.forEach(n => { try { n.stop(); } catch (e) {} });
    try { L.inst.bus.disconnect(); } catch (e) {}
    L.inst = null;
  }
  function targetGain(L) { return curve(L.level) * L.def.norm; }

  function setLevel(id, v, slow) {
    const L = layers[id]; if (!L) return;
    L.level = Math.max(0, Math.min(1, v));
    if (ctx) {
      clearTimeout(L.killT);
      if (playing && L.level > .005) startLayer(L);
      L.gain.gain.setTargetAtTime(targetGain(L), ctx.currentTime, slow ? 1.1 : .25);
      if (L.level <= .005) L.killT = setTimeout(() => { if (L.level <= .005) stopLayer(L); }, slow ? 6000 : 2500);
    }
    if (!slow) presetId = null;
    emit();
  }

  function applyPreset(id) {
    const p = PRESETS.find(x => x.id === id); if (!p) return;
    DEFS.forEach(d => setLevel(d.id, p.mix[d.id] || 0, true));
    presetId = id; emit();
  }

  function play() {
    ensure();
    clearTimeout(teardownT);
    if (!DEFS.some(d => layers[d.id].level > .005)) applyPreset('eave');
    playing = true;
    DEFS.forEach(d => { const L = layers[d.id]; if (L.level > .005) { startLayer(L); L.gain.gain.setTargetAtTime(targetGain(L), ctx.currentTime, .3); } });
    const now = ctx.currentTime;
    playG.gain.cancelScheduledValues(now); playG.gain.setValueAtTime(playG.gain.value, now);
    playG.gain.linearRampToValueAtTime(1, now + 2.5);
    lastTick = performance.now();
    emit();
  }

  function pause(seconds) {
    if (!ctx || !playing) return;
    playing = false;
    const now = ctx.currentTime, dur = seconds || 1.4;
    playG.gain.cancelScheduledValues(now); playG.gain.setValueAtTime(playG.gain.value, now);
    playG.gain.linearRampToValueAtTime(0, now + dur);
    clearTimeout(teardownT);
    teardownT = setTimeout(() => { if (!playing) DEFS.forEach(d => stopLayer(layers[d.id])); }, dur * 1000 + 400);
    emit();
  }
  const toggle = () => (playing ? pause() : play());

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, v));
    if (ctx) volG.gain.setTargetAtTime(curve(volume), ctx.currentTime, .15);
    emit();
  }

  /* ---------------- sleep timer ---------------- */
  function setTimer(minutes, onEnd) {
    if (!minutes) { timer.active = false; timer.total = timer.remaining = 0; if (ctx) fadeG.gain.setTargetAtTime(1, ctx.currentTime, .8); emit(); return; }
    timer.total = minutes * 60; timer.remaining = minutes * 60; timer.active = true; timer.onEnd = onEnd || timer.onEnd;
    if (ctx) fadeG.gain.setTargetAtTime(1, ctx.currentTime, .8);
    emit();
  }
  function fadeWindow() { return Math.min(120, Math.max(20, timer.total * .2)); }

  setInterval(() => {
    const now = performance.now(), dt = (now - lastTick) / 1000; lastTick = now;
    if (!playing) return;
    playedSeconds += dt;
    if (!timer.active) return;
    timer.remaining = Math.max(0, timer.remaining - dt);
    const fw = fadeWindow();
    if (timer.remaining < fw && ctx) {
      const k = Math.pow(timer.remaining / fw, 1.6);
      fadeG.gain.setTargetAtTime(k, ctx.currentTime, .4);
    }
    if (timer.remaining <= 0) {
      timer.active = false;
      pause(2.5);
      const cb = timer.onEnd;
      setTimeout(() => { if (ctx) fadeG.gain.setValueAtTime(1, ctx.currentTime + .1); }, 3500);
      emit('timerEnd');
      if (cb) cb();
    } else emit('tick');
  }, 250);

  /* ---------------- breath cues ---------------- */
  function cue(kind, dur) {
    ensure();
    const t0 = ctx.currentTime + .02, end = t0 + dur;
    const out = gn(0); out.connect(cueG);
    const lp = bq('lowpass', 900, .5); lp.connect(out);
    const lo = 174.61, hi = 261.63;
    const f0 = kind === 'in' ? lo : kind === 'out' ? hi : hi, f1 = kind === 'in' ? hi : kind === 'out' ? lo : hi;
    const peak = kind === 'hold' ? .025 : .07;
    out.gain.setValueAtTime(0, t0);
    out.gain.linearRampToValueAtTime(peak, t0 + Math.min(.8, dur * .3));
    out.gain.setValueAtTime(peak, Math.max(t0 + .8, end - .9));
    out.gain.linearRampToValueAtTime(0, end);
    [[1, 'sine', 1], [2, 'triangle', .18], [1.5, 'sine', .12]].forEach(([m, type, v]) => {
      const o = ctx.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(f0 * m, t0);
      o.frequency.exponentialRampToValueAtTime(f1 * m, end);
      const g = gn(v); chain(o, g, lp); o.start(t0); o.stop(end + .05);
    });
    if (kind !== 'hold') { // airy breath texture
      const n = ctx.createBufferSource(); n.buffer = buf.pink;
      const bp = bq('bandpass', kind === 'in' ? 500 : 1300, .9);
      bp.frequency.setValueAtTime(kind === 'in' ? 500 : 1300, t0);
      bp.frequency.exponentialRampToValueAtTime(kind === 'in' ? 1300 : 450, end);
      const ng = gn(.12); chain(n, bp, ng, out);
      n.start(t0, Math.random() * 3); n.stop(end + .05);
    }
  }

  /* ---------------- events + introspection ---------------- */
  function on(fn) { listeners.push(fn); }
  function emit(type) { listeners.forEach(fn => { try { fn(type || 'change'); } catch (e) { console.warn(e); } }); }

  function rms(ms) { // dev helper: measures output loudness
    return new Promise(res => {
      if (!ctx) return res(0);
      const an = ctx.createAnalyser(); an.fftSize = 2048; comp.connect(an);
      const arr = new Float32Array(an.fftSize); let sum = 0, n = 0;
      const iv = setInterval(() => { an.getFloatTimeDomainData(arr); for (const v of arr) sum += v * v; n += arr.length; }, 50);
      setTimeout(() => { clearInterval(iv); comp.disconnect(an); res(Math.sqrt(sum / Math.max(1, n))); }, ms || 800);
    });
  }

  window.Engine = {
    DEFS, PRESETS, ensure, play, pause, toggle, setLevel, applyPreset, setVolume, setTimer, cue, on, rms,
    get playing() { return playing; },
    get volume() { return volume; },
    get presetId() { return presetId; },
    get timer() { return { active: timer.active, total: timer.total, remaining: timer.remaining }; },
    get playedSeconds() { return playedSeconds; },
    set playedSeconds(v) { playedSeconds = v; },
    level: id => layers[id].level,
    activeLayers: () => DEFS.filter(d => layers[d.id].level > .005),
    get state() { return ctx ? ctx.state : 'none'; },
    get running() { return DEFS.filter(d => layers[d.id].inst).map(d => d.id); }
  };
})();
