# Photo gallery video ads (/photos)

Three vertical video ads (1080×1920, 9:16, 30 fps, 42 s) for Reels, Stories, Shorts and other feed ads. Each ad matches one headline version in `lib/adVariants.ts`, so link it to the matching landing page and the page repeats what the ad said.

| Ad | Story | Link the ad to |
|---|---|---|
| `ad1-guests` | Your photographer clicked 800 photos and your guests 8,000 more, all lost in chats. Then: one QR code at the venue, guests add photos from their phones with no app, you approve them, and they land in one album. | `/photos?v=guests` |
| `ad2-one-link` | Nani couldn't fly in, and the family sends her 300 blurry forwards. Then: one link with every album and a slideshow, *Find my photos* with a selfie, the same link as a QR code at the venue. "Nani has watched it 5 times." | `/photos?v=qr` |
| `ad3-albums` | Where are your wedding photos right now: a pen drive, three folders, `final_final (2).zip`? Then: one gallery with an album for each function (Mehendi, Haldi, Sangeet, Baraat, Wedding, Reception), cut to the beat, plus full-quality video, a PIN and album ZIP downloads. | `/photos?v=albums` |

Every ad comes in two versions:

- `out/<ad>.mp4`: voiceover, music and sound effects.
- `out/<ad>-no-voice.mp4`: music and sound effects only. The on-screen captions tell the whole story, so this one works with the sound off too.

Both are mixed to −14 LUFS, the usual loudness for social video. The stems are kept as `out/<ad>.music.wav`, `.sfx.wav` and `.voice.wav`, so the voice can be replaced (for example with a Hindi or Hinglish voiceover) without touching the rest. To make a silent copy, run `ffmpeg -i out/<ad>.mp4 -an -c:v copy <ad>-silent.mp4`.

`out/` isn't committed (the files are large). Rebuild it with the commands below.

## Before running these ads

- **Find my photos** (face search) is on the Premium and Royal plans only. Ad 2 says so on screen while the feature is shown. Keep that line if the plans change.
- The ads say "Free to start" and "No app needed". Both are true today: the Free plan costs ₹0, and guests use a link. Check them again if the Free plan changes.
- Every photo is a CC0 / public-domain sample from `public/photos/samples/` (see `lib/photos/samples.ts`). The couple (*Aditi & Kabir*), the family chats and the counts (1,248 photos and so on) are made up for the story. The chat screens are a generic messenger, not any real app's design.
- The QR codes in the ads are real: they open `pandoratemplates.com/photos?v=guests` (ad 1) and `?v=qr` (ad 2).

## How they're made

Each ad is one HTML page (`ad*.html`), a small timeline engine (`engine.js`) and shared styles (`base.css`, with the gallery's own colours and fonts). Open a page in a browser to watch it play, or add `?t=12.5` to freeze on a moment.

- `render.mjs` seeks the page to every frame with Playwright (Chromium) and pipes the frames to ffmpeg (H.264, `yuv420p`, `+faststart`). It also saves the ad's sound cues to `out/<ad>.json`.
- `audio.py` builds the soundtrack from those cues with numpy. Nothing comes from stock audio:
  - **Music:** an original 120 BPM track in D major. It uses a plucked-string arpeggio (Karplus–Strong), a dholak groove (*dha* and *ta* strokes), bass, a pad, claps and a shaker. The bars before the reveal are darker and quieter ("the problem"). The full groove drops on the reveal, and the track ends on a held chord. A bar always starts exactly on the reveal, so in ad 3 every album cut lands on a downbeat.
  - **Sound effects:** shutters, whooshes, swipes, message bubbles, pops, ticks, a scan beep, a notification ding, a success chime, a riser and impact, and a tape-stop.
  - **Voice:** [Piper](https://github.com/OHF-Voice/piper1-gpl) text-to-speech with the `en_GB-cori-high` voice. The lines are in each page's `vo(...)` calls. The music dips under the voice automatically.
- `build.sh` runs all three steps and writes both MP4s.

```bash
pip install piper-tts numpy
# voice model (about 110 MB): en_GB-cori-high.onnx and .onnx.json from
# https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_GB/cori/high
VOICE=/path/to/en_GB-cori-high.onnx marketing/photos-ads/build.sh ad1-guests ad2-one-link ad3-albums
```

You also need ffmpeg and Playwright with Chromium. An ad takes about 3 minutes to build. To change a line of voiceover, edit its `vo(time, "text")` call, check that it ends before the next line starts (`audio.py` prints each line's start and end time), and rebuild.

Fonts: Cormorant Garamond and Mukta (SIL Open Font License), in `fonts/`.
