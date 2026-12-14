# 枕月 · Pillow Moon: Home Screen Design, Motion and JavaScript

**Captured:** `index.html` at `#home`, served locally at 800 × 953, 23:19 local time (子时 night state). Image: [home-screenshot.jpg](home-screenshot.jpg).
**Scope:** `css/style.css`, `js/scene.js`, `js/breath.js`, `js/app.js`. I did not read `js/audio.js`, `js/quiz.js` or `js/journal.js`, so audio synthesis and the journal are out of scope here.

---

## 1. Design aesthetic

The project describes itself as "a nocturne in ink: one horizon, one moon, paper-coloured light." The home screen follows that idea closely.

**Palette.** All colours are CSS custom properties on `:root` in `css/style.css`:

| Token | Value | Role |
|---|---|---|
| `--ink` | `#07060b` | Page background, near-black with a violet cast |
| `--paper` | `#efe3c8` | Primary text and the moon, a warm parchment tone |
| `--paper-2/3/4` | paper at 68% / 40% / 22% | Stepped text hierarchy |
| `--hair` | paper at 13% | Hairline rules and borders |
| `--ember` | `#e3a468` | The single warm accent: numerals, hover underlines, active states |

The sky gradient in the canvas moves from `#07060c` at the top to `#2a1d2e` at the horizon, so the lower third reads as a faint violet dusk. Everything else stays in the paper-on-ink range, so the moon stays the brightest thing on screen.

**Typography.** Two serif families, loaded from Google Fonts with local fallbacks:
- `Noto Serif SC` (with Songti SC and STSong as fallbacks) for Chinese text at weight 300.
- `Cormorant Garamond` in italic for the English sublines, such as *know yourself* and *begin*.

Headlines use wide tracking (`letter-spacing: .14em` on the home title, `.32em` on eyebrows). The home title is set in a vertical gradient from `#fbf3df` to `#c9b48f` with `background-clip: text`, so it looks like lit paper.

**Layout.** The screen is asymmetric:
- A fixed 132 px left rail holds a vertical verse (把白昼 / 轻轻折好 / 放在枕边) in `writing-mode: vertical-rl`. The brand mark also uses vertical Chinese.
- The main column holds the title, the state, and a three-column "ritual path" with hairline dividers and a 1 px ember underline that draws in on hover.
- The moon sits in the upper right, at 74% horizontal and 28% vertical in desktop coordinates, so it balances the large title.
- A bottom-left strip shows the week's moons. The four navigation "stations" are drawn as small moon phases (new, waxing, full, waning) on a vertical line down the left edge.

**Texture and framing.** Two fixed overlays sit above the scene:
- A grain layer, an inline SVG `feTurbulence` noise at 5% opacity.
- A radial vignette that darkens the corners.

**Responsive.** Below 999 px the stations move to a bottom bar and the vertical text turns horizontal. Below 680 px the ritual path becomes a single column. The moon's position and size also change through a separate `MOBILE` table in `scene.js`.

**Accessibility.** Focus is shown with a 1 px ember outline, and `prefers-reduced-motion` is respected (see section 4).

---

## 2. Motion effects

Motion is slow by design. The main easing is `--slow: cubic-bezier(.2, .7, .1, 1)`, a fast start and a long soft settle.

### 2.1 Page entry
- `body` starts at `opacity: 0` and fades to 1 over 1.6 s once `body.ready` is added. The class is added on the first `requestAnimationFrame` after boot.
- Each view starts blurred and shifted down 18 px. When it enters (`.view.in`), it goes to `opacity: 1`, `transform: none`, `filter: none` over 1.1 to 1.4 s.
- The outgoing view fades out in 420 ms before the incoming one is shown. The transition is coordinated in JavaScript (section 3).

### 2.2 Staggered rise
- `@keyframes rise` moves an element up 16 px while fading it in over 1.3 s.
- `.view.in .rise` and `.fadein > *` apply it to children, with delays of 0.1 s, 0.2 s and 0.3 s for the second, third and fourth children.

### 2.3 Breathing text and light
- `breatheText` (5 s, infinite) pulses the text-shadow glow of the active mixer labels while sound plays. Two offsets (−1.7 s and −3.1 s) keep neighbouring labels out of phase.
- `halo` is a ring behind the play button that scales from 0.9 to 1.45 and fades out over 4 s while playing.
- `wave` scales a row of ember bars between 0.4 and 1 vertically, to show that sound is live on the home screen.

### 2.4 Hover states
- Buttons lift 1 px and gain a soft ember glow. The small moon glyph inside each button brightens.
- Ritual path cells fade in a gradient background and slide an ember underline across the top edge.
- Quiz options slide 14 px to the right and show a short ember tick on the left.

### 2.5 Ornamental intro animations
- `glyphIn` (2.4 s) brings the large result glyph out of an 18 px blur and a scale of 0.92.
- `settle` (2.8 s) drops the close title from above with a blur, and the second word follows 0.5 s later.
- `veilBreath` (9 s) slowly dims and brightens the "晚安" word on the lights-out screen.

### 2.6 The moon (canvas)
The moon is the main animated object, and it is drawn on canvas (section 3.3):
- It travels between views. Its position, radius, phase and tint are all eased toward per-view targets.
- During breathing it swells and glows with the breath, and nearby motes are pulled toward it.
- After each exhale a ripple ring spreads across the water.

---

## 3. JavaScript implementation

The app is a set of IIFEs that attach to `window`: `Store`, `Scene`, `Engine`, `Breath`, `Quiz`, `Journal` and `App`. There is no framework and no build step.

### 3.1 Router and view transitions (`js/app.js`)

```js
function show(v) {
  if (v === view) return;
  const prev = view && document.querySelector(`.view[data-view="${view}"]`);
  const next = document.querySelector(`.view[data-view="${v}"]`);
  view = v;
  document.body.dataset.view = v;
  ...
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
}
```

- The hash (`#home`, `#know`, `#drift`, `#reflect`) drives navigation. `route()` runs on `hashchange`.
- `display: none` is removed from the incoming view first, then `.in` is added on the next frame. That frame gap is what lets the CSS transition run.
- A 420 ms timeout matches the outgoing fade, so the two views never overlap.
- `Scene.setView(v)` tells the canvas to move the moon to that view's position.

**Home rendering.** `renderHome()` picks a greeting from the clock (早安, 日安, 黄昏了, 入夜了, 夜深了), builds HTML strings for the state block and the week strip, and re-renders whenever the view is entered or the engine state changes.

### 3.2 Breathing pacer (`js/breath.js`)

Breathing is timed with `performance.now()`, not with a counter that could drift.

```js
function loop() {
  raf = requestAnimationFrame(loop);
  const now = performance.now();
  let guard = 0;
  while (guard++ < 40) {
    const dur = mode.phases[phaseIdx][1] * 1000;
    if (now - phaseStart < dur) break;
    level = to;
    ...
    enterPhase(phaseIdx + 1, phaseStart + dur, now - (phaseStart + dur) > 600);
  }
  const [kind, d] = mode.phases[phaseIdx];
  const p = Math.min(1, (now - phaseStart) / (d * 1000));
  level = from + (to - from) * ease(p);
  Scene.setBreath(level, kind === 'in' || kind === 'in2' ? 1 : kind === 'out' ? -1 : 0);
  ...
}
```

- `while (guard++ < 40)` catches up through several phases at once if the tab was backgrounded. The `silent` flag suppresses audio cues when a phase is more than 600 ms late.
- `ease` is a cosine ease-in-out: `.5 - .5 * Math.cos(Math.PI * x)`. The level rises and falls smoothly between 0 and 1.
- `level` is handed to the canvas each frame as the breath value. Its sign (`+1` inhale, `-1` exhale) tells the scene whether to pull particles inward or let them go.
- Pausing records `pausedAt`, and resuming adds the gap to `phaseStart` and `pausedTotal`, so the session timer stays accurate.
- Five modes are defined as arrays of `[phase, seconds]`, for example `4·7·8` as `[['in',4],['hold',7],['out',8]]`.

### 3.3 Scene canvas (`js/scene.js`)

The scene uses four stacked canvases, so only the layers that change are repainted each frame:

| Layer | Updates | Contents |
|---|---|---|
| `sky` | Static (repainted only on tint change) | Gradient, horizon glow, dim stars |
| `top` | Every frame | Twinkling stars, moon glow, moon sprite, rising motes |
| `front` | Static | Three ink ridges and the water base |
| `water` | Every frame | Horizon hairline, moon reflection, breath ripples |

**Moon easing.** Each frame the moon's properties move toward a target with a frame-rate-independent step:

```js
const k = 1 - Math.pow(.04, dt);
['x', 'y', 'r', 'phase', 'tint', 'alpha'].forEach(key => {
  moon[key] = lerp(moon[key], target[key], k * (key === 'alpha' ? 1.6 : 1));
});
```

`0.04^dt` gives the same settling curve whatever the frame rate, so a 30 fps device and a 120 fps device look alike.

**Anchoring.** When the breathing stage is visible, `anchorTo(el)` makes the moon follow that element's `getBoundingClientRect()` every frame. Its centre becomes the moon's position, and its size sets the radius. In the anchored state the reflection is quieter (`boost × 0.55`) so it does not compete with text.

**Breath coupling.** The radius is multiplied by `1 + breath × 0.55`. The glow gets `breath × 0.22` extra alpha. Motes are pulled toward the moon with a force proportional to `breathDir`.

**Phase shading.** `moonSprite()` draws the moon once into an offscreen canvas and caches it by a size bucket and a rounded phase value. The phase is drawn by punching out a circle with `globalCompositeOperation = 'destination-out'`. The cached sprite is then scaled to the current radius, so the moon is not redrawn every frame.

**Adaptive quality.** The frame loop measures its own average frame time over 16 frames. If that average exceeds 50 ms, the device pixel ratio cap drops to 0.8× or 0.6× and the canvases resize. This sets a floor of 0.6 and does not raise quality again.

**Frame rate and visibility.** `frame()` returns early when `document.hidden` is true, and it skips frames closer than 30 ms apart. A calm sky does not need 60 fps.

### 3.4 Interaction helpers (`js/app.js`)

`bindSlider()` is shared by the vertical mixer reeds and the horizontal master volume slider.
- Pointer input uses `setPointerCapture`, so a drag keeps working when the pointer leaves the element.
- Keyboard input covers arrow keys (±5%), PageUp and PageDown (±20%), and Home and End (0% and 100%).

Other details:
- The space bar toggles playback on the drift view, unless focus is on a form control or a button.
- `Escape` or a tap wakes the lights-out veil.
- Preferences such as the last breathing mode and the tone toggle are saved in `localStorage` through `Store`.

---

## 4. Reduced motion

`style.css` has a `prefers-reduced-motion: reduce` block that shortens every animation and transition to 0.01 ms and stops the grain. `scene.js` also reads the same media query and multiplies the scene's time step by 0.35, so the moon and water drift much more slowly.

---

## 5. Observations

- **Unused grain animation.** `@keyframes grain` is defined, but `.grain` has no `animation` property, so the grain layer is static. The reduced-motion block still sets `.grain { animation: none; }`, which does nothing at present. Either add `animation: grain 8s steps(6) infinite` to `.grain`, or remove the keyframes.
- **Screenshot note.** The static file view in the browser pane did not run scripts, so the screenshot was taken from the page served over local HTTP. The screenshot shows the home state with no archetype saved.

---

## 6. Reference files

- `index.html`: structure, font links, script order
- `css/style.css`: tokens, motion keyframes, responsive rules
- `js/app.js`: router, home rendering, quiz, drift and close logic
- `js/scene.js`: canvas scene, moon easing, breath coupling
- `js/breath.js`: breathing pacer and phase timing
