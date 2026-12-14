/* Stillroom · atmosphere — the graded photographs and the light that sits over them.
   One requestAnimationFrame loop. Every value eases with 1 - e^(-dt/τ), so the motion
   looks the same at 30, 60 or 120 fps. On Drift, the photograph stack follows the mix:
   each sound layer brings its own photograph forward in proportion to its share. */
(function () {
  'use strict';

  const reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const KEYS = ['room', 'linen', 'concrete', 'rain', 'ocean', 'pines', 'embers', 'creek', 'field'];
  const el = {}, cur = {}, tgt = {};
  let warm = 0, cool = 0, bloom = .4, tWarm = 0, tCool = 0, tBloom = .4;
  let view = 'tonight', breath = 0, breathOn = false;
  let last = 0, t = 0, raf = 0;
  let root, bloomEl, warmEl, coolEl;

  // the page backdrop never repeats the view's own framed photograph
  const VIEW_BASE = { tonight: 'concrete', profile: 'pines', reflect: 'room' };

  function init() {
    root = document.getElementById('backdrop');
    if (!root) return;
    KEYS.forEach(k => { el[k] = root.querySelector('.bd[data-k="' + k + '"]'); cur[k] = 0; tgt[k] = 0; });
    bloomEl = document.getElementById('bloom');
    warmEl = root.querySelector('.tint-warm');
    coolEl = root.querySelector('.tint-cool');
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = 0; kick(); } });
    computeTargets();
    kick();
  }

  function setView(v) { view = v; computeTargets(); kick(); }
  function setBreath(level, on) { breath = level || 0; breathOn = !!on; }

  function computeTargets() {
    KEYS.forEach(k => { tgt[k] = 0; });
    const E = window.Engine;
    if (view === 'drift' && E) {
      const { shares, total } = E.mixShares();
      const live = E.playing ? 1 : .72;
      let lit = 0;
      E.DEFS.forEach(d => {
        const o = Math.min(1, shares[d.id] * 1.5) * (.5 + .5 * total) * live;
        tgt[d.img] = Math.max(tgt[d.img], o);
        lit += o;
      });
      tgt.room = Math.max(0, .5 - lit * .6) * live;
      tWarm = (shares.fire || 0) * total * .75;
      tCool = ((shares.ocean || 0) + (shares.rain || 0) * .6 + (shares.creek || 0) * .3) * total * .45;
      tBloom = (E.playing ? .45 : .28) + (shares.fire || 0) * .55;
    } else {
      tgt[VIEW_BASE[view] || 'room'] = .42;
      tWarm = 0; tCool = view === 'reflect' ? .15 : 0;
      tBloom = view === 'tonight' ? .55 : .35;
    }
  }

  function kick() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }

  function ease(a, b, dt, tau) { return a + (b - a) * (1 - Math.exp(-dt / tau)); }

  function frame(now) {
    raf = 0;
    if (document.hidden) return;
    const dt = last ? Math.min(.1, (now - last) / 1000) : .016;
    last = now; t += dt;
    if (view === 'drift') computeTargets(); // follows faders live

    const tau = reduce.matches ? .35 : 1.2;
    let moving = false;
    KEYS.forEach(k => {
      const v = ease(cur[k], tgt[k], dt, tau);
      if (Math.abs(v - cur[k]) > .0005) moving = true;
      if (Math.abs(v - cur[k]) > .0005 || (v === 0 && cur[k] !== 0)) el[k] && (el[k].style.opacity = v.toFixed(3));
      cur[k] = v;
    });
    warm = ease(warm, tWarm, dt, .9); cool = ease(cool, tCool, dt, .9);
    warmEl.style.opacity = warm.toFixed(3); coolEl.style.opacity = cool.toFixed(3);

    const b = breathOn ? breath : 0;
    bloom = ease(bloom, tBloom + b * .35, dt, breathOn ? .25 : .9);
    const s = bloomEl.style;
    s.setProperty('--bloom', bloom.toFixed(3));
    if (!reduce.matches) {
      // a slow optical drift, like light moving across a wall
      const W = innerWidth, H = innerHeight, R = Math.max(W, H) * .35;
      const x = W * (.62 + .16 * Math.sin(t * .031)) - R;
      const y = H * (.22 + .12 * Math.cos(t * .023)) - R;
      s.setProperty('--bx', x.toFixed(1) + 'px');
      s.setProperty('--by', y.toFixed(1) + 'px');
      s.setProperty('--bs', (1 + .04 * Math.sin(t * .2) + b * .14).toFixed(3));
      root.style.setProperty('--zoom', (1.05 + .015 * Math.sin(t * .045)).toFixed(4));
    }
    raf = requestAnimationFrame(frame);
  }

  window.Atmosphere = { init, setView, setBreath, refresh: computeTargets };
})();
