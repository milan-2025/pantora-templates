# How to use Pandora Workout: video

A 69-second vertical video (1080x1920, 30 fps) that walks through the app, with a voiceover, sound effects and a soft beat.

| File | What's in it |
| --- | --- |
| [`out/howto.mp4`](out/howto.mp4) | The video, with voiceover, sound effects and music. |

It is filmed from the real app (`public/workout`), not mocked up. Captions and voiceover go step by step:

| Time | Step | What you see |
| --- | --- | --- |
| 0:00 | Intro | "How to use the app" |
| 0:03 | 1. Pick your challenge | Beginner Home Workout, 30 days, daily goals, name, Start my challenge |
| 0:14 | 2. Check in each morning | Sleep 7 h and energy 🙂 |
| 0:19 | 3. Press play | The player: moving figure, countdown, pause, skip |
| 0:30 | 4. Say how it felt | "Workout done!", Just right (the cut is labelled "17 minutes later") |
| 0:34 | 5. Tick your checkpoints | Water three times, steps 8k, daily quests and chest |
| 0:44 | 11 days later | Today with an 8-day streak, then Progress, Food, Together and Rewards |
| 1:03 | End card | Start your challenge free, pandoratemplates.com/workout |

The second half uses a demo account with made-up history (`seed.mjs`), and the video says so on screen.

## How it's made

1. **`capture.mjs` films the app.** It opens `public/workout` in Playwright on a 390x844 phone screen, with no server: `harness.mjs` serves the page files and answers `/api/workout/*` as a signed-in Pro account. The app runs on a fake clock, and each frame moves its timers, animations and transitions on by exactly 1/30 s before a screenshot. So the footage is smooth and comes out the same every time. Taps are real touch events. It writes `out/frames/A` (new account, first day) and `out/frames/B` (eleven days in), each with a `marks.json` of named moments and tap positions.
2. **`render.mjs` makes the video.** `howto.html` puts the frames in a phone, adds captions, the finger on each tap, the "11 days later" card, the intro and the end card. The sound comes from `../workout-ads/audio.mjs`, shared with the ads.

```sh
npm run build-workout                        # if public/workout is missing or out of date
node marketing/workout-howto/capture.mjs     # about 2.5 minutes; again only when the app or the flows change
node marketing/workout-howto/render.mjs      # about 3.5 minutes; writes out/howto.mp4
```

Options for `render.mjs`:
- `--no-vo`, `--no-sfx`, `--no-music` leave a layer out. The file name says so, for example `out/howto-novo.mp4`.
- `--voice <name>` and `--vo-speed <n>` work as for the ads.
- `--stills` writes PNG previews to `out/stills` instead of video. Add `--at 12.5,30` for particular moments.

The picture is cached in `out/.cache`, so changing only the audio re-renders in seconds.

## Editing

- **Words and timing:** `SCRIPT` at the top of `render.mjs` lists every caption and voiceover line. Each one is tied to a moment that `capture.mjs` marks (for example `A.checkin`) plus an offset in seconds. If you re-film with longer or shorter holds, the words move with the footage. A line that would run into the next one is sped up a little, and past 1.25× you get a warning.
- **What happens on screen:** the `firstDay` and `dayTwelve` functions in `capture.mjs`. `r.tap(selector, seconds)` taps and then waits, `r.hold(seconds)` waits, `r.reveal(selector)` scrolls something into view, and `r.mark(name)` names a moment for the script.
- **Your own voiceover:** `vo/howto-3.wav` (or `.mp3`, `.m4a`) replaces line 3 of `SCRIPT`, counting voiceover lines only.
- **Sample data:** `seed.mjs`. The demo account is "Priya" (priya@example.com).

The voice is `en_GB-cori-high` (public domain), so the video is fine for commercial use. See the licensing notes in `../workout-ads/README.md`.
