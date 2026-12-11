# Pandora Workout ads

Three 15-second vertical ads (1080×1920, 30 fps, H.264 + AAC) for Reels, Shorts, TikTok and Stories.

Each ad comes in two cuts: `out/adN-….mp4` has music only (made to be watched muted), and `out/adN-…-sfx-vo.mp4` adds sound effects and a voiceover.

| File | Angle | Link to use |
|---|---|---|
| `out/ad1-home.mp4` | Get fit at home: the player counting with you (voice cues, 3-2-1 beeps, easier/harder swaps) | `/workout?v=home` |
| `out/ad2-streak.mp4` | Never miss a day: streaks, week ticks, a buddy's cheer, chest gift, levels and badges | `/workout?v=streak` |
| `out/ad3-shaadi.mp4` | Shaadi Fit: wedding countdown plan (arms and back, sangeet cardio, yoga) | `/workout?v=shaadi` |

Linking each ad to its `?v=` variant shows the matching landing-page headline (see `LP_HERO` in `workout-app/landing.js`).

Copy follows the landing page and `programs.js`. The CTA says "Start your challenge free" without a day count, because the trial length comes from the API at runtime. Ad 2 carries "App screens shown for illustration" (Riya and the numbers are sample data), and ad 3 a not-medical-advice line.

## Editing and re-rendering

- `ads.html` holds all three ads. Open `ads.html?ad=2` in a browser to watch one loop live.
- `node marketing/workout-ads/render.mjs` renders all three; pass `1`, `2` or `3` for some of them and `--stills` for PNG previews instead of video.
- The picture takes about a minute per ad and is cached in `out/.cache` until `ads.html` changes, so re-rendering with different sound takes seconds.
- Needs Playwright's Chromium and ffmpeg.

## Sound effects and voiceover

| Option | What it does |
|---|---|
| `--sfx` | Adds sound effects: whooshes on scene changes, pops when labels appear, ticks as counters roll, chimes for the badge and level-up, the app's 3-2-1 beeps, and a riser and thump into the end card. |
| `--vo` | Adds a voiceover. The music ducks under it automatically. |
| `--no-music` | Leaves the beat out. |
| `--voice <name>` | Picks another [Piper voice](https://huggingface.co/rhasspy/piper-voices) (default `en_GB-cori-high`). |
| `--vo-speed <n>` | Speaking speed, 1 = the voice's normal pace (default 1.08). |

For example, `node marketing/workout-ads/render.mjs 3 --sfx --vo` writes `out/ad3-shaadi-sfx-vo.mp4`. The file name always says which options went in.

**Cues and script:** `cues.mjs` holds each ad's voiceover lines and sound-effect cues, with times in seconds. Change a line's `text` to change what is said. `say` is only for text-to-speech: it spells Hindi words the way the voice should pronounce them, for example "Shahdee" for Shaadi. If a line runs into the next one, it is sped up a little to fit. Past 1.25× speed, the script warns you to shorten the line.

**Your own voiceover:** put recordings in `marketing/workout-ads/vo/`. They can come from a voice artist, your phone, or ElevenLabs and similar tools. Recordings take priority over the generated voice.
- `vo/ad1.wav` (or `.mp3`, `.m4a`) is a whole track for ad 1, starting at 0:00.
- `vo/ad1-2.wav` replaces only line 2 of ad 1 and is placed at that line's time.

**Generated voice:** without recordings, lines are spoken by [Piper](https://github.com/rhasspy/piper), a free offline voice (`pip install piper-tts`; the voice downloads once to `~/.cache/pantora-voices`). If Piper isn't installed, ffmpeg's much more robotic built-in voice is used instead.

**Licensing:**
- The sound effects and music are synthesized, so there is nothing to license.
- The default voice, `en_GB-cori-high`, and the alternatives `en_US-kristin-medium` and `en_US-joe-medium` are trained on public-domain or CC0 recordings.
- Several other Piper voices (for example `ryan`, `hfc_female`, `lessac`) are trained on **non-commercial** datasets, so don't use them in paid ads. Check a voice's MODEL_CARD before you switch.
