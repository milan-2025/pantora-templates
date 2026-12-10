# Pandora Workout ads

Three 15-second vertical ads (1080×1920, 30 fps, H.264 + AAC) for Reels, Shorts, TikTok and Stories.

| File | Angle | Link to use |
|---|---|---|
| `out/ad1-home.mp4` | Get fit at home: the player counting with you (voice cues, 3-2-1 beeps, easier/harder swaps) | `/workout?v=home` |
| `out/ad2-streak.mp4` | Never miss a day: streaks, week ticks, a buddy's cheer, chest gift, levels and badges | `/workout?v=streak` |
| `out/ad3-shaadi.mp4` | Shaadi Fit: wedding countdown plan (arms and back, sangeet cardio, yoga) | `/workout?v=shaadi` |

Linking each ad to its `?v=` variant shows the matching landing-page headline (see `LP_HERO` in `workout-app/landing.js`).

Copy follows the landing page and `programs.js`. The CTA says "Start your challenge free" without a day count, because the trial length comes from the API at runtime. Ad 2 carries "App screens shown for illustration" (Riya and the numbers are sample data), and ad 3 a not-medical-advice line.

## Editing and re-rendering

- `ads.html` holds all three ads. Open `ads.html?ad=2` in a browser to watch one loop live.
- `node marketing/workout-ads/render.mjs` renders all three (about 1 minute each); pass `1`, `2` or `3` for one, and `--stills` for PNG previews instead of video.
- Needs Playwright's Chromium and ffmpeg. The music is a synthesized 120 BPM beat (ad 1 also has the app's countdown beeps), so there are no licensing issues.
