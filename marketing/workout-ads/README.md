# Pandora Workout ads

Six vertical ads (1080×1920, 30 fps, H.264 + AAC) for Reels, Shorts, TikTok and Stories: three 15-second ads and three 30-second ones.

Each ad comes in two cuts: `out/adN-….mp4` has music only (made to be watched muted), and `out/adN-…-sfx-vo.mp4` adds sound effects and a voiceover.

**15 seconds:**

| File | Angle | Link to use |
|---|---|---|
| `out/ad1-home.mp4` | Get fit at home: the player counting with you (voice cues, 3-2-1 beeps, easier/harder swaps) | `/workout?v=home` |
| `out/ad2-streak.mp4` | Never miss a day: streaks, week ticks, a buddy's cheer, chest gift, levels and badges | `/workout?v=streak` |
| `out/ad3-shaadi.mp4` | Shaadi Fit: wedding countdown plan (arms and back, sangeet cardio, yoga) | `/workout?v=shaadi` |

**30 seconds:**

| File | Story | Link to use |
|---|---|---|
| `out/ad4-tour.mp4` | The full tour: why challenges fade by week 2 → nine challenges in four phases → the coach → streaks, levels, badges and quests → long-term tracking | `/workout` |
| `out/ad5-beginner.mp4` | New to workouts: 10 minutes a day → gentle plans → easier versions and "too hard" → the plan grows with you → retests | `/workout?v=beginner` |
| `out/ad6-family.mp4` | Work out together: own challenge each → weekly leaderboard → nudges and cheers → invite with one link | `/workout?v=family` |

Linking each ad to its `?v=` variant shows the matching landing-page headline (see `LP_HERO` in `workout-app/landing.js`).

Copy follows the landing page and `programs.js`. The CTA says "Start your challenge free" without a day count, because the trial length comes from the API at runtime. Ads 2 and 4–6 carry "App screens shown for illustration": names, streaks and XP are sample data, as on the landing page, and ad 5's push-up test is marked "Example". Ads 3–5 have a not-medical-advice line. Ad 6 says "Up to 7 people on one plan*", with the footnote "7 people on Pro, 3 on Basic", from the landing page FAQ.

## Editing and re-rendering

- `ads.html` holds ads 1–3 and `ads-long.html` ads 4–6; both share `ads.css`. Open `ads.html?ad=2` or `ads-long.html?ad=5` in a browser to watch one loop live.
- `node marketing/workout-ads/render.mjs` renders all six; pass numbers (`4 5 6`) for some of them and `--stills` for PNG previews instead of video.
- The picture takes about a minute per 15 seconds of ad and is cached in `out/.cache` until its page or `ads.css` changes, so re-rendering with different sound takes seconds.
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

**Code:** the sound effects, voice and mix live in `audio.mjs`, which the how-to video (`../workout-howto`) shares. Add a new sound effect to its `SFX` map and both can use it.
