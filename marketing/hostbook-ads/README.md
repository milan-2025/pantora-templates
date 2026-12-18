# HostBook video ads

Six vertical (9:16, 1080×1920, 30 fps) ads for HostBook, each about 60 seconds, for Instagram/Facebook Reels and Stories, YouTube Shorts and WhatsApp Status. Every ad is animated from code, so text, prices and timings can be changed and the video rendered again.

| # | File | Angle | Voice |
|---|---|---|---|
| 1 | `out/01-one-book.mp4` | The overview: from register and WhatsApp chaos to one book | Female (US) |
| 2 | `out/02-guest-register.mp4` | Guest IDs, check-in links, police register and Form C | Female (US) |
| 3 | `out/03-real-profit.mp4` | What each listing really earns, statement and Excel export for the CA | Female (US) |
| 4 | `out/04-one-calendar.mp4` | Airbnb, Booking.com and direct bookings in one calendar, caretaker accounts | Female (US) |
| 5 | `out/05-booking-website.mp4` | Your own booking website, guests book on WhatsApp with no commission | Female (US) |
| 6 | `out/06-a-day-with-hostbook.mp4` | A host's day from 8 am to 10 pm: templates, cleaning list, repeat reminders | Female (US) |

## Versions of each ad (in `out/`)

- `<ad>.mp4`: music, sound effects and voice-over
- `<ad>_no-voiceover.mp4`: music and sound effects only (the on-screen text tells the story)
- `<ad>_silent.mp4`: no sound, to add your own music or voice in an editor (made by the render script; not committed, to keep the repo smaller)
- `<ad>.srt`: captions of the voice-over, to upload with the video (Meta and YouTube both take `.srt`)
- `stems/<ad>/vo.m4a`, `sfx.m4a`, `music.m4a`: the three audio layers on their own, for your own mix

The sound is mixed to about −14 LUFS, the level Instagram and YouTube play at.

## What's in the ads (and what to check before running them)

- The app screens are the real HostBook screenshots from `public/hostbook/shots/` and app-style mock-ups, all with **demo** guests, numbers and listings (marked "Demo data" where a real screenshot is shown). No real customer data.
- Claims follow the HostBook page (`app/(hostbook)/hostbook/page.tsx`): calendar links sync every few hours (said on screen), the app doesn't push prices to booking sites (never claimed), website enquiries come by WhatsApp with no booking fee.
- The end card says **"Plans from ₹999 a year · no auto-renewal"** and **"Try it free. No card needed."** These are the live prices in the top README (December 2026). If prices change, edit `E.endCard` in `engine/engine.js` and render again.
- Music and sound effects are synthesised in `scripts/make-audio.py`; there are no samples, so no licences to worry about. The voice is [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0 open weights), generated offline.

## Preview in a browser

```bash
node marketing/hostbook-ads/scripts/serve.mjs
# open http://127.0.0.1:8123/marketing/hostbook-ads/player.html
```

Pick an ad, scrub the timeline or press Play (plays the mixed audio once the ad has been rendered; untick "voice" for the version without voice-over).

## Render again

Needs ffmpeg, Node with Playwright (and Chromium), and Python with `kokoro-onnx soundfile scipy numpy`.

```bash
pip install kokoro-onnx soundfile scipy
mkdir -p marketing/hostbook-ads/.kokoro && cd marketing/hostbook-ads/.kokoro
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
cd ../../..
node marketing/hostbook-ads/scripts/render.mjs                 # all six (about 10 minutes each)
node marketing/hostbook-ads/scripts/render.mjs 03-real-profit  # just one
node marketing/hostbook-ads/scripts/render.mjs --audio-only    # voice, music and timing only, no video
```

Steps for each ad: voice-over lines → scene lengths (a scene always waits for its line) → music, effects and mixes → frames → MP4s, stems and captions. Working files go to `build/` (not committed).

## Change an ad

Each ad is one file in `ads/`. A scene has:

- `vo`: the voice-over line. Change it and the scene's length follows. Words the voice gets wrong are respelled in `SAY` in `scripts/make-vo.py`.
- `min`: the shortest the scene may be, in seconds.
- `build(S)`: makes the scene's elements once and returns `update(t)`, which places everything for time `t`. `S.sfx("ding", 1.2)` puts a sound effect 1.2 s into the scene (effects are listed in `scripts/make-audio.py`).
- `tr`: how the scene comes in: `push` (default), `wipe`, `zoom`, `slide` or `cut`.
- Per ad: `voice` (any Kokoro voice, e.g. `af_heart`, `af_bella`, `bf_emma`, `am_michael`) and `music` (`bpm`, `key`, `mood`: `bright`, `warm`, `calm` or `night`).

Shared parts (headlines, phone frame, notifications, end card, icons) live in `engine/engine.js`; styles in `engine/engine.css`.
