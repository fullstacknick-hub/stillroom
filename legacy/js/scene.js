/* 枕月 · scene — the living night: sky, ink ridges, one moon, its reflection.
   The moon travels between views and, during breathing, becomes the breath itself.

   Four stacked canvases keep per-frame work small:
     sky    (static)  gradient, horizon glow, quiet stars
     top    (live)    twinkling stars, moon glow, moon, embers
     front  (static)  ink ridges + water — the moon can set behind the hills
     water  (live)    horizon hairline, moon reflection, breath ripples          */
(function () {
  'use strict';

  const DESK = {
    home:    { x: .74, y: .28, r: .085, phase: 0,    tint: 0 },
    know:    { x: .88, y: .17, r: .050, phase: .62,  tint: .3 },
    drift:   { x: .50, y: .16, r: .045, phase: 0,    tint: .6 },
    reflect: { x: .975, y: .56, r: .036, phase: -.55, tint: .35 },
    close:   { x: .84, y: .62, r: .060, phase: 0,    tint: 1 }
  };
  const MOBILE = {
    home:    { x: .70, y: .15, r: .12,  phase: 0,    tint: 0 },
    know:    { x: .86, y: .11, r: .04,  phase: .62,  tint: .3 },
    drift:   { x: .86, y: .22, r: .045, phase: 0,    tint: .6 },
    reflect: { x: .88, y: .10, r: .034, phase: -.55, tint: .35 },
    close:   { x: .50, y: .17, r: .10,  phase: 0,    tint: 1 }
  };

  const L = {}; // layers: { sky, top, front, water } -> { cv, cx }
  let W = 0, H = 0, DPR = 1, HY = 0, FY = 0;
  let stars = [], rows = [], motes = [], ridges = [], ripples = [];
  let view = 'home', anchorEl = null, anchorHide = false;
  const moon = { x: .74, y: .28, r: .085, phase: 0, tint: 0, alpha: 1 };
  const target = Object.assign({}, moon);
  let breath = 0, breathTarget = 0, breathDir = 0, breathOn = false;
  const sprite = document.createElement('canvas');
  let spriteKey = '', spriteR = 0, spriteS = 0, bgKey = -1;
  let last = 0, t = 0;
  let dprCap = 1.5, perfN = 0, perfT = 0;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rand = mulberry(7);

  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const lerp = (a, b, k) => a + (b - a) * k;
  const isMobile = () => W < 760;

  function init(canvas) {
    // the given canvas becomes the live "top" layer; the rest are created around it
    const mk = (id, before) => {
      const c = document.createElement('canvas');
      c.className = 'scene-layer'; c.id = 'scene-' + id; c.setAttribute('aria-hidden', 'true');
      canvas.parentNode.insertBefore(c, before ? canvas : canvas.nextSibling);
      return c;
    };
    const sky = mk('sky', true);
    const water = mk('water', false);
    const front = mk('front', false); // inserted right after top, so: sky, top, front, water
    canvas.classList.add('scene-layer');
    [['sky', sky], ['top', canvas], ['front', front], ['water', water]].forEach(([k, c]) => { L[k] = { cv: c, cx: c.getContext('2d') }; });
    resize();
    window.addEventListener('resize', resize);
    requestAnimationFrame(frame);
  }

  function sizeLayer(k, top, height) {
    const { cv, cx } = L[k];
    cv.width = Math.max(1, Math.round(W * DPR)); cv.height = Math.max(1, Math.round(height * DPR));
    cv.style.top = top + 'px'; cv.style.width = W + 'px'; cv.style.height = height + 'px';
    cx.setTransform(DPR, 0, 0, DPR, 0, -top * DPR); // draw in page coordinates
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, dprCap);
    W = window.innerWidth; H = window.innerHeight;
    HY = Math.round(H * (isMobile() ? .78 : .7));
    FY = Math.floor(HY - H * .07);
    sizeLayer('sky', 0, HY + 2);
    sizeLayer('top', 0, HY + 1);
    sizeLayer('front', FY, H - FY);
    sizeLayer('water', HY, H - HY);
    spriteKey = ''; bgKey = -1;
    rand = mulberry(7);
    const n = Math.round(Math.min(230, W * H / 6000));
    stars = [];
    for (let i = 0; i < n; i++) {
      stars.push({ x: rand() * W, y: Math.pow(rand(), 1.4) * HY * .96, s: rand() < .08 ? 1.6 : rand() * .9 + .3, p: rand() * 6.28, f: .3 + rand() * 1.2, live: rand() < .28 });
    }
    rows = [];
    for (let y = HY + 2; y < H; y += 3) rows.push({ y, len: .4 + rand() * 1.4, ph: rand() * 6.28, sp: .6 + rand() * 1.2 });
    ridges = [0, 1, 2].map(layer => {
      const pts = [], amp = H * (.05 - layer * .014), seed = rand() * 100;
      for (let x = -10; x <= W + 10; x += 8) {
        const u = x / W;
        const h = Math.sin(u * 5.1 + seed) * .45 + Math.sin(u * 11.7 + seed * 2) * .25 + Math.sin(u * 23 + seed) * .1 + Math.sin(u * 2.3 + seed * .5) * .5;
        pts.push([x, HY - Math.max(0, h * .5 + .55) * amp + layer * H * .006]);
      }
      return { pts, layer };
    });
    motes = [];
    for (let i = 0; i < 24; i++) motes.push(newMote(true));
    applyTarget(!last);
  }

  function newMote(anywhere) {
    return { x: rand() * W, y: anywhere ? HY - rand() * H * .45 : HY - rand() * 30, vx: (rand() - .5) * 6, vy: -2 - rand() * 4, a: 0, life: 0, max: 8 + rand() * 14, s: .6 + rand() * 1.2 };
  }

  function applyTarget(snap) {
    const p = (isMobile() ? MOBILE : DESK)[view] || DESK.home;
    Object.assign(target, p);
    target.alpha = anchorHide ? 0 : 1;
    if (anchorEl) {
      const r = anchorEl.getBoundingClientRect();
      if (r.width > 0) {
        target.x = (r.left + r.width / 2) / W;
        target.y = (r.top + r.height / 2) / H;
        target.r = Math.min(r.width, r.height) * .26 / Math.min(W, H);
        target.phase = 0;
      }
    }
    if (snap) Object.assign(moon, target);
  }

  function setView(v) { view = v; applyTarget(false); }
  function anchorTo(el) { anchorEl = el || null; applyTarget(false); }
  function setBreath(b, dir) {
    if (b == null) { breathOn = false; breathTarget = 0; breathDir = 0; return; }
    breathOn = true; breathTarget = b; breathDir = dir || 0;
  }
  function ripple() { ripples.push({ t: 0 }); }

  /* ---------- static layers ---------- */
  function renderStatic(tint) {
    const s = L.sky.cx;
    s.clearRect(0, 0, W, HY + 2);
    const sky = s.createLinearGradient(0, 0, 0, HY);
    sky.addColorStop(0, mix('#07060c', '#040308', tint));
    sky.addColorStop(.55, mix('#110d1b', '#0a0812', tint));
    sky.addColorStop(1, mix('#2a1d2e', '#161020', tint));
    s.fillStyle = sky; s.fillRect(0, 0, W, HY + 2);
    const hg = s.createRadialGradient(W * .5, HY, 0, W * .5, HY, W * .7);
    hg.addColorStop(0, `rgba(217,154,91,${.10 * (1 - tint * .6)})`);
    hg.addColorStop(1, 'rgba(217,154,91,0)');
    s.fillStyle = hg; s.fillRect(0, 0, W, HY + 2);
    s.fillStyle = '#efe3c8';
    for (const st of stars) {
      if (st.live) continue;
      s.globalAlpha = Math.min(1, (HY - st.y) / (H * .18)) * (.35 + .3 * Math.sin(st.p));
      s.fillRect(st.x, st.y, st.s, st.s);
    }
    s.globalAlpha = 1;

    const f = L.front.cx;
    f.clearRect(0, FY, W, H - FY);
    ridges.slice().reverse().forEach(rg => {
      f.fillStyle = ['#0c0a12', '#100d17', '#15111d'][rg.layer];
      f.beginPath(); f.moveTo(-10, HY + 1);
      for (const [x, y] of rg.pts) f.lineTo(x, y);
      f.lineTo(W + 10, HY + 1); f.closePath(); f.fill();
    });
    const wg = f.createLinearGradient(0, HY, 0, H);
    wg.addColorStop(0, mix('#15111e', '#0d0a14', tint));
    wg.addColorStop(1, '#050408');
    f.fillStyle = wg; f.fillRect(0, HY, W, H - HY);
  }

  /* moon sprite: rendered at a size bucket, scaled when drawn */
  function moonSprite(R, phase) {
    const bucket = Math.max(8, Math.ceil(R / 12) * 12);
    const key = bucket + '|' + Math.round(phase * 120);
    if (key !== spriteKey) {
      spriteKey = key; spriteR = bucket;
      const pad = Math.ceil(bucket * .2) + 2, S = Math.ceil(bucket * 2 + pad * 2);
      spriteS = S;
      sprite.width = Math.ceil(S * DPR); sprite.height = Math.ceil(S * DPR);
      const m = sprite.getContext('2d');
      m.setTransform(DPR, 0, 0, DPR, 0, 0);
      m.clearRect(0, 0, S, S);
      const c = S / 2, r = bucket;
      const g = m.createRadialGradient(c - r * .35, c - r * .4, r * .1, c, c, r);
      g.addColorStop(0, '#fbf3df'); g.addColorStop(.65, '#efe3c8'); g.addColorStop(1, '#cdbd9c');
      m.fillStyle = g; m.beginPath(); m.arc(c, c, r, 0, 6.2832); m.fill();
      [[-.3, -.12, .42, .09], [.28, .22, .3, .07], [.05, -.48, .2, .05], [-.12, .42, .26, .05], [.45, -.2, .18, .04]].forEach(([dx, dy, rr, a]) => {
        const x = c + dx * r, y = c + dy * r, mg = m.createRadialGradient(x, y, 0, x, y, rr * r);
        mg.addColorStop(0, `rgba(110,94,74,${a})`); mg.addColorStop(1, 'rgba(110,94,74,0)');
        m.fillStyle = mg; m.beginPath(); m.arc(x, y, rr * r, 0, 6.2832); m.fill();
      });
      if (Math.abs(phase) > .01) {
        const d = (1 - Math.abs(phase)) * 2 * r * Math.sign(phase);
        m.globalCompositeOperation = 'destination-out';
        const sg = m.createRadialGradient(c + d, c, r * .9, c + d, c, r * 1.04);
        sg.addColorStop(0, 'rgba(0,0,0,1)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
        m.fillStyle = sg; m.beginPath(); m.arc(c + d, c, r * 1.05, 0, 6.2832); m.fill();
        m.globalCompositeOperation = 'source-over';
      }
    }
    return R / spriteR; // scale factor
  }

  /* ---------- frame ---------- */
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    if (last && now - last < 30) return; // a calm sky needs no more than ~30 fps
    const raw = last ? (now - last) / 1000 : .016;
    let dt = Math.min(.3, raw); last = now;
    // adaptive quality: slow frames → render at a lower resolution
    if (dprCap > .6 && raw < .6) {
      perfN++; perfT += raw;
      if (perfN >= 16) {
        const avg = perfT / perfN;
        if (avg > 1 / 20) { dprCap = Math.max(.6, Math.min(dprCap, DPR) * (avg > 1 / 10 ? .6 : .8)); resize(); }
        perfN = 0; perfT = 0;
      }
    }
    if (reduce) dt *= .35;
    t += dt;

    if (anchorEl) applyTarget(false);
    const k = 1 - Math.pow(.04, dt);
    ['x', 'y', 'r', 'phase', 'tint', 'alpha'].forEach(key => { moon[key] = lerp(moon[key], target[key], k * (key === 'alpha' ? 1.6 : 1)); });
    breath = lerp(breath, breathTarget, 1 - Math.pow(.02, dt));

    const tk = Math.round(moon.tint * 24);
    if (tk !== bgKey) { bgKey = tk; renderStatic(tk / 24); }

    const minWH = Math.min(W, H);
    const mx = moon.x * W, my = moon.y * H;
    const R = moon.r * minWH * (1 + (breathOn ? breath * .55 : 0));

    /* --- top: live stars, glow, moon, embers --- */
    const c = L.top.cx;
    c.clearRect(0, 0, W, HY + 1);
    c.fillStyle = '#efe3c8';
    for (const s of stars) {
      if (!s.live) continue;
      c.globalAlpha = (.55 + .45 * Math.sin(t * s.f + s.p)) * Math.min(1, (HY - s.y) / (H * .18)) * (s.s > 1.2 ? .95 : .65);
      c.fillRect(s.x, s.y, s.s, s.s);
    }
    c.globalAlpha = 1;
    if (moon.alpha > .01) {
      const glowA = (.16 + (breathOn ? breath * .22 : 0)) * moon.alpha;
      const gR = R * 6;
      const gl = c.createRadialGradient(mx, my, R * .6, mx, my, gR);
      gl.addColorStop(0, `rgba(239,227,200,${glowA})`);
      gl.addColorStop(.35, `rgba(217,170,120,${glowA * .3})`);
      gl.addColorStop(1, 'rgba(239,227,200,0)');
      c.fillStyle = gl;
      const x0 = Math.max(0, mx - gR), y0 = Math.max(0, my - gR);
      const x1 = Math.min(W, mx + gR), y1 = Math.min(HY + 1, my + gR);
      if (x1 > x0 && y1 > y0) c.fillRect(x0, y0, x1 - x0, y1 - y0);
      if (my - R < HY) {
        const sc = moonSprite(R, moon.phase), S = spriteS * sc;
        c.globalAlpha = moon.alpha;
        c.drawImage(sprite, mx - S / 2, my - S / 2, S, S);
        c.globalAlpha = 1;
      }
    }
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.life += dt;
      if (breathOn && moon.alpha > .3) {
        const dx = mx - m.x, dy = my - m.y, dist = Math.hypot(dx, dy) + 1;
        const pull = breathDir * 22 / Math.max(.6, dist / 200);
        m.vx += dx / dist * pull * dt; m.vy += dy / dist * pull * dt;
      }
      m.vx *= (1 - .4 * dt); m.vy *= (1 - .4 * dt);
      m.x += (m.vx + Math.sin(t * .7 + i) * 3) * dt;
      m.y += (m.vy - 1.5) * dt;
      const lifeP = m.life / m.max;
      m.a = Math.sin(Math.min(1, lifeP) * Math.PI) * (.35 + .35 * Math.sin(t * 2 + i));
      if (lifeP >= 1 || m.y < 0 || m.x < -20 || m.x > W + 20) { motes[i] = newMote(false); continue; }
      if (m.y > HY || m.a <= 0) continue;
      c.fillStyle = `rgba(230,175,112,${m.a})`;
      c.fillRect(m.x - m.s, m.y - m.s, m.s * 2, m.s * 2);
    }

    /* --- water: hairline, reflection, ripples --- */
    const w = L.water.cx;
    w.clearRect(0, HY, W, H - HY);
    const hx = Math.max(.02, Math.min(.98, moon.x));
    const hl = w.createLinearGradient(0, 0, W, 0);
    hl.addColorStop(0, 'rgba(239,227,200,0)');
    hl.addColorStop(Math.max(0, hx - .3), 'rgba(239,227,200,.10)');
    hl.addColorStop(hx, 'rgba(239,227,200,.42)');
    hl.addColorStop(Math.min(1, hx + .3), 'rgba(239,227,200,.10)');
    hl.addColorStop(1, 'rgba(239,227,200,0)');
    w.fillStyle = hl; w.fillRect(0, HY, W, 1);

    if (my < HY && moon.alpha > .02) {
      const mirror = HY + (HY - my) * .85;
      const spread = Math.max(R * 2.6, (HY - my) * .9);
      const boost = (1 + (breathOn ? breath * .5 : 0)) * (anchorEl ? .55 : 1); // quieter under text
      w.fillStyle = '#efe3c8';
      for (const row of rows) {
        const d = (row.y - mirror) / spread;
        const depth = (row.y - HY) / (H - HY);
        const base = Math.exp(-d * d) * .55 + .06 * Math.max(0, 1 - depth);
        const a = base * (.45 + .55 * Math.sin(t * row.sp * 1.3 + row.ph)) * moon.alpha * boost;
        if (a < .015) continue;
        const len = R * row.len * (.8 + depth * 1.6) * (1 + (breathOn ? breath * .3 : 0));
        const off = Math.sin(t * .9 + row.y * .045) * R * .25 + Math.sin(t * 1.7 + row.ph) * R * .08;
        w.globalAlpha = Math.min(.75, a);
        w.fillRect(mx - len / 2 + off, row.y, len, 1.2);
      }
      w.globalAlpha = 1;
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i]; rp.t += dt;
      const life = 5.5;
      if (rp.t > life) { ripples.splice(i, 1); continue; }
      const p = rp.t / life;
      const rx = R * (1 + p * 7), ry = rx * .08;
      const ry0 = HY + Math.min(H - HY - 10, Math.max(0, HY - my) * .25 + 14);
      w.strokeStyle = `rgba(239,227,200,${.22 * (1 - p)})`;
      w.lineWidth = 1;
      w.beginPath(); w.ellipse(mx, ry0, rx, ry, 0, 0, 6.2832); w.stroke();
    }
  }

  function mix(a, b, k) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const r = Math.round(lerp(pa >> 16, pb >> 16, k)), g = Math.round(lerp(pa >> 8 & 255, pb >> 8 & 255, k)), bl = Math.round(lerp(pa & 255, pb & 255, k));
    return `rgb(${r},${g},${bl})`;
  }

  window.Scene = {
    init, setView, anchorTo, setBreath, ripple,
    hideMoon(v) { anchorHide = !!v; applyTarget(false); },
    refresh() { applyTarget(false); },
    get quality() { return DPR; },
    get debug() { return { x: moon.x * W, y: moon.y * H, tx: target.x * W, ty: target.y * H, W, H, DPR }; }
  };
})();
