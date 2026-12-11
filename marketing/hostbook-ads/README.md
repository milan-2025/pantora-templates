# HostBook video ads

Three vertical video ads for HostBook, ready for Instagram/Facebook Reels and Stories, YouTube Shorts and WhatsApp Status.

| File | Length | Story | Send clicks to |
|---|---|---|---|
| `out/hostbook-ad1-paperwork.mp4` | 18.5 s | ID photos in WhatsApp, register on paper, Form C at midnight → check-in link with Aadhaar checked as it's typed → police register printed in one tap → Form C details ready to copy, with a 24-hour reminder | `https://pandoratemplates.com/hostbook` |
| `out/hostbook-ad2-profit.mp4` | 18 s | ₹69,300 came in, but how much did you keep? → cleaning, bills and repairs drop into the ledger, leaving the real profit → the Money screen, per listing and any dates → a statement and Excel for your CA | `https://pandoratemplates.com/hostbook?v=profit` |
| `out/hostbook-ad3-calendar-website.mp4` | 18.5 s | Bookings in three places? → Airbnb and Booking.com calendar links feed one calendar → your own booking website, 0% commission, guests book on WhatsApp → caretaker sees only what you allow | `https://pandoratemplates.com/hostbook?v=book` |

Each link's `?v=` picks the landing-page headline (`lib/adVariants.ts`) that matches the ad's end card, so the page says what the ad promised.

**Specs:** 1080 × 1920 (9:16), 30 fps, H.264, about 3.5 MB each. The words are on screen, so every version works with the sound off.

**Versions with sound:** each ad also comes as `out/hostbook-<ad>-voice-sfx.mp4`, with a voiceover and sound effects. It's loudness-normalised to −14 LUFS, the level Instagram, Facebook and YouTube play at. Effects-only (`-sfx`) and voice-only (`-voice`) versions take about 20 seconds to make (see [Sound](#sound)); they aren't kept in git.

**Honesty:** every screen is either the real app (`public/hostbook/shots/`) or built to match it, with the same demo guests and numbers. Each scene is labelled *demo guest*, *demo numbers* or *the real app · demo data*. Only features the landing page already promises are shown. No prices are shown, because they're set in the admin and can change.

## Suggested ad text

**Ad 1, paperwork**
- Primary text: Guests send their details and IDs from a link before they arrive. Aadhaar and other IDs are checked as they're typed, the police register prints in one tap, and foreign guests' Form C details are ready to copy.
- Headline: Guest IDs and Form C. Sorted.
- Button: Sign up

**Ad 2, profit**
- Primary text: Payouts, platform fees, cleaning, bills and repairs in one place, with real profit for each listing and a statement your CA will like.
- Headline: See what each listing really earns
- Button: Sign up

**Ad 3, calendar and website**
- Primary text: Paste your Airbnb and Booking.com calendar links and bookings arrive on their own. Get your own booking page with no commission, and give your caretaker a sign-in that shows only what you allow.
- Headline: Every booking. One book.
- Button: Sign up

## Sound

The silent video is always made first; sound goes on a copy, so you never lose the muted version.

```bash
node marketing/hostbook-ads/render.cjs --sfx --voice --audio-only   # voice + effects onto the existing videos → out/*-voice-sfx.mp4
node marketing/hostbook-ads/render.cjs --sfx --audio-only           # effects only → out/*-sfx.mp4
node marketing/hostbook-ads/render.cjs --voice --audio-only ad2-profit   # voice only, one ad → out/*-voice.mp4
node marketing/hostbook-ads/render.cjs --sfx --voice                # draw the frames again too (after changing the animation)
```

Sound needs Python 3 with numpy, and `piper-tts` for the computer voice: `pip install numpy piper-tts`. If that Python isn't `python3`, set `PYTHON=/path/to/python`.

**Sound effects** are synthesised in `audio.py`, so there's nothing to license: whoosh, swish, pop, thunk, tap, tick (typing), chime, coin, notify, strike (marker), stamp, paper (printer) and swell (end card chord). Each ad's page lists its cues in `window.SFX` as `[seconds, effect, volume, pitch]`, timed to the animation. To use your own sounds, put files named after the effect (`pop.wav`, `whoosh.mp3` …) in a folder and add `--sfx-dir that-folder`.

**Voiceover** lines are in each page's `window.VO`. `text` is the script; `say` is how the computer voice should read it, for example "Host Book" or "Booking dot com". The computer voice is [Piper](https://github.com/OHF-Voice/piper1-gpl), which runs offline. The default `en_GB-cori-high` is a British female voice trained on public-domain LibriVox recordings, so it's fine for ads. It's downloaded once (about 110 MB) into `.voices/`. To try another voice, add `--voice-model NAME`: `en_US-joe-medium` (male, CC0) and `en_US-john-medium` (male, public domain) are also fine for commercial use. Several other Piper voices are *non-commercial only*, so check a voice's MODEL_CARD before using it. `--voice-speed 1.1` reads 10% faster.

Each line has to finish before the next one starts. If a line runs long, it's sped up by up to 20% and the log says so. If it's still over, shorten the line or move its `t`.

**Your own voice:** for the most natural ads, record the lines yourself or have a voice artist do it, ideally in Indian English or Hinglish. Use any app, then name each file after the line's `id` and put it in a folder per ad:

```
my-voice/ad1-paperwork/01-hook.m4a, 02-checkin.m4a, …
my-voice/ad2-profit/01-hook.wav, …
node marketing/hostbook-ads/render.cjs --sfx --voice --audio-only --voice-dir my-voice
```

Recordings are cleaned up (low-cut, light compression, levelled) and placed at the same times. Any line without a recording falls back to the computer voice.

| Ad | id | Starts | Line |
|---|---|---|---|
| 1 | `01-hook` | 0.2 s | Guest IDs on WhatsApp? There's an easier way. |
| 1 | `02-checkin` | 3.6 s | Send a check-in link before they arrive. IDs are checked as they type. |
| 1 | `03-register` | 8.6 s | Your police register prints in one tap. |
| 1 | `04-form-c` | 12.35 s | Foreign guest? Form C details are ready to copy. |
| 1 | `05-cta` | 15.7 s | HostBook. Try it free today. |
| 2 | `01-hook` | 0.2 s | Sixty-nine thousand rupees came in. How much did you keep? |
| 2 | `02-expenses` | 4.0 s | Add your cleaning, bills and repairs, and see your real profit. |
| 2 | `03-listings` | 8.4 s | See it for every listing, for any dates. |
| 2 | `04-statement` | 12.4 s | Then send your CA a clean statement. |
| 2 | `05-cta` | 15.1 s | HostBook. Try it free today. |
| 3 | `01-hook` | 0.1 s | Bookings on Airbnb, Booking.com and WhatsApp? |
| 3 | `02-calendar` | 3.8 s | Paste your calendar links once, and every booking lands in one calendar. |
| 3 | `03-website` | 7.9 s | Your own booking website. Guests book direct, with no commission. |
| 3 | `04-caretaker` | 12.7 s | Your caretaker sees only what you allow. |
| 3 | `05-cta` | 15.4 s | HostBook. Try it free today. |

## Changing and re-rendering

Each ad is one HTML page (`ad1-paperwork.html`, `ad2-profit.html`, `ad3-calendar-website.html`) with a `renderFrame(t)` function that draws the frame at `t` seconds. `base.css` and `lib.js` hold the shared look and animation helpers, and `fonts/` holds the brand fonts (DM Serif Display and Poppins, both under the SIL Open Font License).

```bash
node marketing/hostbook-ads/render.cjs                       # all three → out/*.mp4 (about 2 minutes)
node marketing/hostbook-ads/render.cjs ad2-profit            # one ad
node marketing/hostbook-ads/render.cjs ad2-profit --still 1,6.5,10   # PNG stills to check a change
```

Needs Playwright with Chromium and `ffmpeg` (plus Python for sound, above). To preview while editing, open a page in a browser and run `renderFrame(5)` in the console.
