# Pandora Wedding Planner: video ad

`pandora-wedding-planner-ad.mp4`: 1920×1080, 30 fps, 2 min 3 s, H.264 + AAC, with an original synthesized soundtrack. No voice-over: every line is on screen, so it works with the sound off (most feed views are muted).

## Script

| Time | Scene | On screen |
|---|---|---|
| 0:00 | Opening | "Every wedding begins with a date." / "…and about a thousand things to remember." Marigold petals. |
| 0:08 | The chaos | WhatsApp messages, sticky notes and `Guest_list_FINAL_v7 (2).xlsx` pile up. "Sound familiar?" Then they are pulled away. |
| 0:19 | Brand reveal | Plum circle opens: Pandora · Wedding Planner. "Your whole wedding, planned in one place." Guests · Functions · Budget · Vendors · Payments · Shagun |
| 0:27 | Dashboard | Desktop dashboard in a laptop. "See the whole shaadi at a glance." 97 days to go · ₹5.79 L paid · 2 payments overdue |
| 0:37 | Guests | "Every guest, RSVP and room, in one list." Families, RSVPs per function, rooms and dietary notes, duplicate check |
| 0:48 | Budget & payments | "Know where every rupee goes, from Roka to Vidaai." PAID stamp |
| 0:59 | Functions & tasks | "Ready from day one." 10 functions (Roka to Vidaai), 90+ tasks with deadlines |
| 1:09 | Vendors, catering, rooms, shagun | Four phones. "Compared, counted and sorted, so you don't have to." |
| 1:20 | Family | "Mummy, Papa, Didi… everyone on one plan." Live updates from each person. Can edit or view only |
| 1:31 | Everything else | WhatsApp invites, wedding-day mode, free photo gallery, works like an app, restore points, no passwords |
| 1:44 | Offer | "Start your 31-day free trial." No card needed · Free for 31 days · Ready in 2 minutes. One-time plans from ₹1,999, no subscription |
| 1:55 | End card | "Plan the wedding. Enjoy the wedding." Start free trial → pandoratemplates.com/planner |

Product screens are the real ones from `public/planner/lp/` (the sample wedding, Ananya & Arjun), and each product scene says "Screens show a sample wedding". Numbers in the callouts are the ones on those screens. Prices and trial length come from the README's live prices; **if those change in the admin, change scene 11 and re-render.**

Each scene stays on screen for at least 8 s (most for 10.7 s), so the last line in a scene can be read before the cut.

## Change and re-render

- `ad.html`: the whole ad as one page. Each `<section class="scene">` has a start `--s` and length `--len`; each element's `--r` is its entrance time from the scene start. Open it through a local server from the repository root with `?play` to watch it (`?play&t=45` starts at 45 s), or without `?play` and `?t=45` to see a still.
- `music.py`: the soundtrack (numpy only). Bars are 8/3 s at 90 BPM; the scene cuts land on bar lines. If you change a scene's `--s`/`--len`, change `CUTS` at the top of `music.py` and `window.DURATION` in `ad.html` to match.
- `render.mjs`: `node video-ad/render.mjs [out.mp4] [fps]` from the repository root. Needs Playwright's Chromium, ffmpeg and python3 with numpy. About 7 minutes on 4 cores.

For a 9:16 or 1:1 cut, the layouts in `ad.html` would need their own positions; the timing and music can stay.
