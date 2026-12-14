# Stillroom

A quiet room for the end of the day. Stillroom is a small sleep ritual in four parts: a short sleep profile, a soundscape mixer with a breathing pacer, a bedside dim mode, and a morning journal.

## Run

Open `index.html` in any current browser, or serve the folder:

```
npx serve .
```

There is no build step and no framework. Every sound is synthesized live with the Web Audio API. Photographs are stored locally in `assets/img/`. Fonts (Geist, Geist Mono) load from Google Fonts. If they can't load, the app falls back to system fonts, and each photograph has a dark gradient behind it.

## The four parts

| View | What it does |
|---|---|
| **01 Tonight** | A greeting that follows the time of day, your profile, tonight's soundscape and breathing rhythm, last night at a glance, and a seven-night strip. |
| **02 Profile** | Six questions → one of five profiles (The Replayer, The Late Clock, The Light Sleeper, The Tight Shoulders, The Early Riser). Each profile sets a soundscape and a breathing rhythm. |
| **03 Drift** | A seven-channel mixer (rain, ocean, wind, fire, creek, night insects, brown noise), six presets, master volume and a sleep timer that fades out over the last 20%. Next to it is a breathing instrument with five rhythms (4-7-8, coherent, box, sigh, long exhale). Breathing is timed with `performance.now()`, so it doesn't drift. |
| **04 Reflect** | A monthly calendar, a morning check-in (bed and wake times, quality 1–5, how you felt on waking, a short note), and a fourteen-night trend with plain-language notes. |

## Two details

- **The room follows the mix.** On Drift, each sound layer has its own photograph. As you raise a fader, its photograph comes forward in proportion to its share of the mix. Fire warms the light and ocean or rain cools it. Breathing also brightens the light a little.
- **Bedside dim.** Press **D** or the Dim button for a near-black screen with a dim, red-shifted clock, the timer and one sound control. It keeps the screen awake where the browser supports Wake Lock. Tap or press **Esc** to return.

## Keys

- `Space` on Drift: play / pause
- `D`: bedside dim · `Esc`: leave it
- Faders: arrow keys ±5, PageUp/PageDown ±20, Home/End
- Calendar: arrow keys move between days

Data stays in this browser's `localStorage`, under the `stillroom.` prefix.

## Files

```
index.html
css/tokens.css     palette, type, motion tokens
css/app.css        layout, components, responsive, reduced motion
js/store.js        localStorage + date helpers
js/audio.js        Web Audio synthesis engine, mixer, sleep timer, breath tones
js/atmosphere.js   photograph crossfade, light bloom, warmth (one rAF loop)
js/breath.js       breathing instrument timing and rendering
js/profile.js      questions and profiles
js/journal.js      calendar, check-in, trend chart
js/dim.js          bedside dim + wake lock
js/app.js          routing and view logic
assets/img/        photographs (see assets/CREDITS.md)
legacy/            the previous Chinese-language build (枕月 · Pillow Moon)
```

Photographs from Unsplash, used under the Unsplash License. Credits are in [assets/CREDITS.md](assets/CREDITS.md).
