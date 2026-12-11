# Pandora Wedding Planner: video ad

`pandora-wedding-planner-ad.mp4`: 1920×1080, 30 fps, 1 min 7 s, H.264 + AAC, with an original synthesized soundtrack. No voice-over: every line is on screen, so it works with the sound off (most feed views are muted).

## Script

| Time | Scene | On screen |
|---|---|---|
| 0:00 | The chaos | WhatsApp messages, sticky notes and `Guest_list_FINAL_v7 (2).xlsx` pile up. "Sound familiar?" Then they are pulled away. |
| 0:08 | Brand reveal | Plum circle opens: Pandora · Wedding Planner. "Your whole wedding, in one place." |
| 0:13 | Dashboard | Desktop dashboard in a laptop. "The whole shaadi at a glance." 97 days to go · ₹5.79 L paid so far |
| 0:21 | Guests | "Every guest and RSVP, in one list." Bride side and groom side · RSVPs for every function · Rooms and pickups sorted |
| 0:29 | Budget & payments | "Know where every rupee goes." Budget by category · Every advance tracked · Reminders before it's due · PAID stamp |
| 0:37 | Family | "Mummy, Papa, Didi… one plan." Live updates from each person. Live on every phone |
| 0:45 | Everything else | Three cards: 90+ tasks, ready · WhatsApp invites · Free photo gallery |
| 0:53 | Offer | "Start your 31-day free trial." No card needed · Ready in 2 minutes. One-time plans from ₹1,999, no subscription |
| 1:01 | End card | "Plan the wedding. Enjoy the wedding." Start free trial → pandoratemplates.com/planner |

Product screens are the real ones from `public/planner/lp/` (the sample wedding, Ananya & Arjun), and each product scene says "Sample wedding shown". Numbers in the callouts are the ones on those screens. Prices and trial length come from the README's live prices; **if those change in the admin, change the offer scene and re-render.**

Kept short by showing less, not by rushing: each scene has one headline and at most three short points, all on screen within about 2 s, then held for 5 to 6 s. Text is sized for phones (headlines 100 px, points 40 px on a 1080 px frame).

## Change and re-render

- `ad.html`: the whole ad as one page. Each `<section class="scene">` has a start `--s` and length `--len`; each element's `--r` is its entrance time from the scene start. Open it through a local server from the repository root with `?play` to watch it (`?play&t=45` starts at 45 s), or without `?play` and `?t=45` to see a still.
- `music.py`: the soundtrack (numpy only). Bars are 8/3 s at 90 BPM; the scene cuts land on bar lines. If you change a scene's `--s`/`--len`, change `CUTS` at the top of `music.py` and `window.DURATION` in `ad.html` to match.
- `render.mjs`: `node video-ad/render.mjs [out.mp4] [fps]` from the repository root. Needs Playwright's Chromium, ffmpeg and python3 with numpy. About 4 minutes on 4 cores.

For a 9:16 or 1:1 cut, the layouts in `ad.html` would need their own positions; the timing and music can stay.
