# Leithaus — "اسمع الخبر" (audio demo)

A small demo page for Leithaus Daily: two ways to listen to a news story instead of reading it.

- **اسمع** — on-device text-to-speech (Web Speech API, `ar-EG`), no file, instant.
- **صوت مسجّل** — a pre-recorded WAV played through an `<audio>` element.

The three stories on the page are placeholders for the demo, not real reporting.

## Files

- `index.html` — page
- `styles.css` — Leithaus identity: night base, sunrise accent, grain
- `app.js` — player logic (speech + audio, one at a time, stop control)
- `assets/logo.svg` — Leithaus logo (used as-is)
- `assets/story-1..3.wav` — the recorded versions

Static site, no build step. Hosted with GitHub Pages.
