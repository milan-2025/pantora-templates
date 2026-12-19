# LeadFlow CRM: five video ads

Five ~60-second ads for LeadFlow CRM, each with a voiceover, sound effects and a music bed that can be used together or apart.
Every frame is rendered from the HTML scenes in `src/`, so the text, timing and look can be changed and the ads rebuilt in a few minutes.

| # | File | Length | Angle | Voice | Sends people to |
|---|---|---|---|---|---|
| 1 | `ad1-leads-go-cold` | 63 s | Problem → fix: a paid lead nobody called, then the Today screen, one-tap WhatsApp, pipeline, campaign report, ₹499 for the team | Joe (male) | `/crm-software` |
| 2 | `ad2-a-day-with-leadflow` | 62 s | A day from 9 AM to 6 PM: Sheet sync, Today screen, call log, WhatsApp, reminder, team report, campaign report | LJ (female) | `/crm-software` |
| 3 | `ad3-real-estate` | 61 s | Real estate mode: unit grid, holds that stop double-selling, site visits, shareable pages, channel partners, documents | Joe (male) | `/real-estate-crm` |
| 4 | `ad4-pricing-and-setup` | 63 s | Whole-team pricing (₹499 / ₹999, not per user) and the three-step setup, data ownership, paying in the app | LJ (female) | `/crm-software` |
| 5 | `ad5-five-minutes` | 58 s | Speed to lead: Meta form → Google Sheet → LeadFlow → caller's phone, "5 minutes, not 5 hours" | Joe (male) | `/crm-software` |

## What is in `out/<ad>/`

| File | Use it for |
|---|---|
| `<ad>.mp4` | The finished ad: voiceover + music + sound effects |
| `<ad>-no-voiceover.mp4` | Music + sound effects only (the on-screen text tells the story by itself) |
| `<ad>.srt` | Captions of the voiceover. Upload with the video on Meta/YouTube: most feed views start muted |
| `stems/voiceover.mp3`, `stems/music.mp3`, `stems/sfx.mp3` | Separate tracks, in sync with the video, to re-mix in any editor (e.g. voice only, or your own music under the voice). For a fully silent ad, mute the track in the ad tool or editor |

Video: 1920×1080, 30 fps, H.264. Audio: AAC 192 kb/s, loudness normalised to about −14 to −15 LUFS (the usual range for social video).

Scenes that show numbers say *demo data* (or *app screen · demo data* for real app screenshots), like the sales page. The names, leads and amounts are made up.

## Rebuild or change an ad

Needs Python 3 with `numpy`, `scipy` and `piper-tts`, Node with Playwright's Chromium, and `ffmpeg`.

```bash
pip install numpy scipy piper-tts
bash marketing/crm-ads/build/get-voices.sh              # downloads the two voices (~180 MB, not committed)
cd marketing/crm-ads
python3 build/build.py src/ad1-leads-go-cold.html      # ~3 minutes per ad; writes out/ad1-leads-go-cold/
python3 build/build.py src/ad1-leads-go-cold.html --stills 2,10,30   # quick PNG frames in build/.cache/<ad>/stills/
```

Open any `src/*.html` in a browser to watch it play in real time (space pauses, arrow keys skip a second). Without a build, each scene uses its `data-min` length.

Each `<section class="scene">` is one shot:

- `data-vo`: the line the voice says, written as it should appear in captions (`build/vo.py` turns `₹499`, `CRM`, `9:15` and similar into how they are said).
- `data-min`: the shortest the scene may run. A scene lasts for its line plus a short pause, or `data-min`, whichever is longer, so the ads re-time themselves when a line changes.
- `data-sfx`: sound effects as `name@seconds`, with `*gain` and `:arguments` where needed, e.g. `ding@1.2*0.6; ticks@0:12:0.15`. The names are in `SFX` at the bottom of the effects part of `build/audio.py`.
- Animation delays (`--d`) are counted from the start of the scene.

On `<body>`: `data-voice` (Piper voice), `data-ls` (speaking speed, lower is faster), and the music settings `data-bpm`, `data-key` (MIDI note), `data-drop` (scene index where the beat comes in) and `data-intro` (`tense` or `soft`).

## Licences

- **Voices:** Piper (offline neural text-to-speech) with `en_US-joe-medium` (trained on a CC0 dataset) and `en_US-ljspeech-high` (public-domain LJ Speech). Both can be used in paid ads. Many other Piper voices (ryan, lessac, hfc_*, alan) are non-commercial or research-only: check a voice's MODEL_CARD before switching.
- **Music and sound effects** are synthesised from scratch by `build/audio.py`: no samples or stock tracks, so there is nothing to license.
- **Fonts and screenshots** are the site's own (`public/fonts`, `public/crm-shots`, `public/home/crm-phone.webp`, `public/CRM/icon-192.png`).
