# Wedding Guest App: video ads

Six vertical (9:16, 1080×1920, 30 fps) ads of 60 seconds each for the wedding guest app (`/w/<invite>/<family>`). Each ad comes in three versions, so the voiceover and sound are optional:

| File | Sound |
|---|---|
| `out/<ad>.mp4` | voiceover + music + sound effects |
| `out/<ad>-no-voiceover.mp4` | music + sound effects |
| `out/<ad>-silent.mp4` | none (add your own track) |
| `out/<ad>.srt` | voiceover captions, for platforms that show captions on muted autoplay |

Separate stems for editing are in `build/<ad>/`: `vo.wav`, `music.wav`, `sfx.wav` (and `video.mp4` with no audio). `out/` and `build/` are not committed: run the build to make them.

## The ads

| # | Ad | Angle | Voice | Music |
|---|---|---|---|---|
| 1 | `ad1-one-link` | Problem → solution: the hundred phone calls, then one WhatsApp link with schedule, directions, calendar, RSVP, stay and announcements | warm female (US) | playful pizzicato |
| 2 | `ad2-wedding-bingo` | Wedding bingo: squares, a bingo, the live leaderboard, the couple's own squares | upbeat female (US) | dhol and tumbi |
| 3 | `ad3-guest-camera` | The disposable camera: 10 shots per function, couple approval, shared gallery, a heart of 300 photos | soft female (US) | cinematic piano and strings |
| 4 | `ad4-a-letter-for-every-family` | Emotional: a personal letter per family, their own functions and stay, Hindi for Nani, the countdown | female (UK) | gentle piano |
| 5 | `ad5-brides-side-vs-grooms-side` | Playful rivalry: side chat rooms, a bingo tug of war, the gallery, "everyone wins" | male (US) | dhol |
| 6 | `ad6-set-up-in-minutes` | For the couple: the Guest App page in the planner, features, sending links, live replies, photo approval, plans | calm male (US) | lo-fi chill |

The voiceover scripts are in `scripts.json` (one line per clip); each ad's HTML sets when every line starts (`vo(...)`).

Sample wedding in every ad: Riya & Arjun, Udaipur, 14 Feb 2027, families Sharma, Kapoor, Mehta, Gupta. Ads 1, 4, 5 and 6 end on "Start free" (the Free plan: up to 10 families); none show prices, since prices are set in Admin → Guest app plans & prices. Ad 6 names the plans and what they unlock, as in `lib/guestApp/plans.ts`; change it there if the plans change.

## How it is made

Everything is generated here, with no stock footage, samples or paid services:

- **Pictures**: each ad is an HTML page (`ads/*.html`) on a deterministic timeline (`lib/stage.js`: every frame is a pure function of time). The phone screens (`lib/screens.js`) copy the real guest app's look (`public/guest-app/app.css`). `tools/render.cjs` steps the page frame by frame in Chromium (Playwright) and pipes the frames to ffmpeg.
- **Voiceover**: [Kokoro](https://github.com/thewh1teagle/kokoro-onnx) text-to-speech (open weights, Apache 2.0), offline. `tools/make_vo.py` fixes a few Indian words it mispronounces (sangeet, Nani, bidaai).
- **Music and sound effects**: synthesized from scratch in `tools/audio.py` (Karplus-Strong plucks, additive piano, dhol and tabla-like drums, pads, bells, shutter, whooshes…). The music ducks under the voice; both mixes are normalised to −14 LUFS.
- **Fonts**: Poppins, Cormorant Garamond, Great Vibes and Noto Sans Devanagari (all SIL Open Font License), in `fonts/`. Emoji: Noto Color Emoji (OFL).

## Preview and rebuild

Open any `ads/<ad>.html` in Chrome to watch it play in real time (`?t=20` starts at 20 s, `?still=20` freezes there).

```bash
pip install kokoro-onnx soundfile numpy scipy
# Kokoro model files (once): kokoro-v1.0.onnx and voices-v1.0.bin from
# https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0, saved as kokoro.onnx and voices.bin
KOKORO_DIR=/path/to/models python3 tools/make_vo.py            # voiceover clips for every ad (or name ads)
tools/build.sh ad1-one-link ad2-wedding-bingo                    # frames → video, audio mix, three versions + .srt
node tools/render.cjs ad3-guest-camera --stills 5,12.5,30        # quick PNG checks
```

Rendering takes about 6 minutes per ad on 4 cores. If you change a voiceover line, its length changes: check that it still fits before the next line starts (`tools/audio.py` warns about overlaps).

## Using them

- Instagram Reels, Facebook/Instagram Stories, YouTube Shorts, WhatsApp Status: upload as is (9:16, under 60 s on Shorts: trim the last half second if a platform needs strictly under 60).
- For a feed (4:5), crop 1080×1350 from the centre: titles sit in the top 300 px and the end card is centred, so check the first scene of each ad after cropping.
- Each ad opens on its first scene with no fade from black; for a cover image, pick a frame a few seconds in, once the headline is up.
