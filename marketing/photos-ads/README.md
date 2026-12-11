# Ad videos for /photos (Pandora Wedding Photo Sharing)

Three vertical ads for Reels, Stories and Shorts: 1080×1920 (9:16), 30 fps, H.264, about 15 seconds each. Each ad follows one of the `?v=` angles in `lib/adVariants.ts`, so send its clicks to the matching landing variant.

Every ad comes in three versions:

| Version | File | Use it for |
|---|---|---|
| Silent | `out/<ad>.mp4` | Adding your own music in Ads Manager, or placements that autoplay muted |
| Sound effects | `out/<ad>-sfx.mp4` | Whooshes, pops, shutter clicks, the QR scan beep and chimes, timed to the animation |
| Sound effects + voiceover | `out/<ad>-sfx-voice.mp4` | A warm female voice reading a short script over the effects |

| File | Angle | Story | Link to |
|---|---|---|---|
| `out/ad-guests.mp4` | guests | The photographer caught the stage, guests caught the rest → QR at the venue → guests upload from their phones → couple approves | `/photos?v=guests` |
| `out/ad-qr.mp4` | qr | "Send the photos na 🙏" messages → one QR code at the venue → the gallery on a guest's phone → same link sent to relatives who couldn't come | `/photos?v=qr` |
| `out/ad-albums.mp4` | albums | A messy pile of forwarded photos sorts into Haldi / Mehendi / Sangeet / Wedding albums → full quality with videos and ZIP download → PIN for privacy | `/photos?v=albums` |

### Longer ads (30–41 s)

For Reels and Stories when you want to tell more, YouTube in-feed, or retargeting people who already visited /photos. Same size, same three versions (silent, `-sfx`, `-sfx-voice`).

| File | Length | Story | Link to |
|---|---|---|---|
| `out/ad-long-nani.mp4` | 36 s | A story: Nani can't travel to the wedding, the family sends blurry forwards all week, Aanya makes one gallery, adds every photo, sends Nani one link, and Nani watches the whole wedding as a slideshow ("She's watched it eleven times") | `/photos` |
| `out/ad-long-tour.mp4` | 41 s | How it works: 1 Create, 2 Add photos, 3 Share (link or QR card), then what guests get, face search, PIN privacy, "Pay once. No monthly fees." | `/photos` |
| `out/ad-long-compare.mp4` | 31 s | Before / with Pandora, four times: fifty phones → one link, blurry forwards → full quality, one endless scroll → an album per function, "where are my photos?" → selfie search | `/photos` |

Guest uploads and face/selfie search are labelled "Premium & Royal" on screen, as on the landing page. The Nani story is a dramatised example with made-up people, not a customer testimonial.

### How-to video (82 s, 16:9)

`out/howto.mp4` (plus `-sfx` and `-sfx-voice`) is a 1920×1080 tutorial for YouTube, the /photos page or a help page. Instructions sit on the left, the app on the right with a cursor clicking through it, and a step tracker runs along the bottom:

1. **Create**: pandoratemplates.com/photos → names and email → *Create my gallery* (dashboard link emailed)
2. **Add photos**: *Photos* tab → *Into album* → choose or drop photos/videos, repeat for each function
3. **Arrange**: *⇅ Arrange* → drag → *Set as cover* → *Save order*
4. **Share**: *Share* tab → *Copy link* / *Send on WhatsApp* → *Download QR card*
5. **Privacy & guests**: *Private PIN* → *Save PIN*; *Settings* → *Guests can add their photos*; *Select all* → *Approve*
6. **What guests see**: PIN, cover, *Open gallery*, album tabs, full-screen view, *⤓ Download album*, *Add your photos*

The screens are rebuilt in HTML from the real pages (`lib/photos/pages/landing.ts`, `manage.ts`, `gallery.ts`), using their labels, tabs, default albums and colours. If those pages change, update `howto.html` / `howto.js` to match and re-render. `howto.html` sets its own size (`window.AD_SIZE`), which `render.mjs` and `still.mjs` read.

All the ads end on the same card: "Create my gallery, free" and pandoratemplates.com/photos. Headlines, captions and Ken Burns moves leave the top ~280 px and bottom ~340 px clear for the platform's own overlays. The photos come from `public/photos/samples/`. "Aanya & Kabir" and the relatives' names are made up.

Before running these, check claims against the live plans in the admin (**Photo gallery plans & prices**). The ads make no price claim, and they don't say that guest uploads are free.

## Sound effects, voiceover and music

```sh
node marketing/photos-ads/sound.mjs                    # sound effects + voiceover, all three ads
node marketing/photos-ads/sound.mjs --sfx              # sound effects only
node marketing/photos-ads/sound.mjs ad-qr --voice      # voiceover only, one ad
node marketing/photos-ads/sound.mjs --music bed.mp3    # add your own licensed music too (it dips under the voice)
```

`sound.mjs` adds sound to the silent videos in `out/`, so it doesn't re-render the frames and takes seconds. `render.mjs` takes the same flags (`--sfx --voice --music file`) to render and add sound in one go. Extra options: `--voice-name` picks another voice, and `--wav` also saves the mixed soundtrack to `out/audio/` for a video editor. The mix is normalised to −14 LUFS with peaks below −1.5 dB, the usual target for Instagram and YouTube.

- **Where the cues live:** in each ad's HTML, next to the animation they belong to. `sfx(4.9, 'scan', 0.5)` plays the scan sound at 4.9 s at half volume (an optional fourth number changes the pitch), and `say(3.65, 'Put one QR code at the venue.')` starts a voice line. The effects are synthesised in `sfx.mjs`: whoosh, swish, pop, bloop, tap, chime, sparkle, shutter, scan, thud, slap and rattle. They need no sample files and carry no licence terms.
- **Voice:** made offline with the open-source [Kokoro](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) model (Apache 2.0) using `voice.py`. Set it up once with `cd marketing/photos-ads && python3 -m venv .venv && .venv/bin/pip install kokoro-onnx soundfile`. The first run downloads the model (~325 MB) into `.cache/`. Each line has to finish before the next one starts. A line that runs long is spoken up to 30% faster to fit, and if that's still not enough `sound.mjs` prints ⚠ and you should shorten the text. Other voices: `af_bella`, `bf_emma` (British), `am_michael` (male), `hf_alpha` / `hm_omega` (Hindi, for a Hindi or Hinglish script).
- **Pronunciation:** write a word's exact pronunciation in IPA after it, e.g. `Haldi{hˈʌldiː}`, `Mehendi{mˈɛhəndiː}`, `Sangeet{sˈʌŋɡiːt}`. The braces are never spoken.
- **Your own voice artist:** save line *n* of an ad (counting from 1) as `voice/<ad>/<n>.wav` (or .mp3, .m4a). It replaces the generated line and starts on the same cue.

## Edit and re-render

- Each ad is one HTML file (`ad-*.html`) with shared `ads.css`, `ads.js` (timeline) and `end-card.js`. Open a file in Chrome to watch it loop, or add `?t=8.5` to freeze it at 8.5 s.
- `node marketing/photos-ads/render.mjs` renders all three into `out/`. Pass names to render only some, e.g. `node marketing/photos-ads/render.mjs ad-qr`. It needs Playwright's Chromium and `ffmpeg`.
- `node marketing/photos-ads/still.mjs ad-qr 3 9 14` saves JPG stills at the given seconds for a quick check.
