# Ad videos for /photos (Pandora Wedding Photo Sharing)

Three vertical ads for Reels, Stories and Shorts: 1080×1920 (9:16), 30 fps, H.264, about 15 seconds each. They have **no audio**, so add a licensed track in Meta Ads Manager or another editor. Each ad follows one of the `?v=` angles in `lib/adVariants.ts`, so send its clicks to the matching landing variant.

| File | Angle | Story | Link to |
|---|---|---|---|
| `out/ad-guests.mp4` | guests | The photographer caught the stage, guests caught the rest → QR at the venue → guests upload from their phones → couple approves | `/photos?v=guests` |
| `out/ad-qr.mp4` | qr | "Send the photos na 🙏" messages → one QR code at the venue → the gallery on a guest's phone → same link sent to relatives who couldn't come | `/photos?v=qr` |
| `out/ad-albums.mp4` | albums | A messy pile of forwarded photos sorts into Haldi / Mehendi / Sangeet / Wedding albums → full quality with videos and ZIP download → PIN for privacy | `/photos?v=albums` |

All three end on the same card: "Create my gallery, free" and pandoratemplates.com/photos. Headlines, captions and Ken Burns moves leave the top ~280 px and bottom ~340 px clear for the platform's own overlays. The photos come from `public/photos/samples/`. "Aanya & Kabir" and the relatives' names are made up.

Before running these, check claims against the live plans in the admin (**Photo gallery plans & prices**). The ads make no price claim, and they don't say that guest uploads are free.

## Edit and re-render

- Each ad is one HTML file (`ad-*.html`) with shared `ads.css`, `ads.js` (timeline) and `end-card.js`. Open a file in Chrome to watch it loop, or add `?t=8.5` to freeze it at 8.5 s.
- `node marketing/photos-ads/render.mjs` renders all three into `out/`. Pass names to render only some, e.g. `node marketing/photos-ads/render.mjs ad-qr`. It needs Playwright's Chromium and `ffmpeg`.
- `node marketing/photos-ads/still.mjs ad-qr 3 9 14` saves JPG stills at the given seconds for a quick check.
