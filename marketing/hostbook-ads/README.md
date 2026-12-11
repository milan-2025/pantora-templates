# HostBook video ads

Six vertical video ads for HostBook: three short ones (about 18 s) and three long ones (49–60 s). There's also a 16:9 [how-to video](#how-to-video) that walks a new host through setting up, recorded from the real app. They're ready for Instagram/Facebook Reels and Stories, YouTube Shorts and WhatsApp Status. The long ones also work as in-feed video and for retargeting people who watched a short ad.

**Short ads**

| File | Length | Story | Send clicks to |
|---|---|---|---|
| `out/hostbook-ad1-paperwork.mp4` | 18.5 s | ID photos in WhatsApp, register on paper, Form C at midnight → check-in link with Aadhaar checked as it's typed → police register printed in one tap → Form C details ready to copy, with a 24-hour reminder | `https://pandoratemplates.com/hostbook` |
| `out/hostbook-ad2-profit.mp4` | 18 s | ₹69,300 came in, but how much did you keep? → cleaning, bills and repairs drop into the ledger, leaving the real profit → the Money screen, per listing and any dates → a statement and Excel for your CA | `https://pandoratemplates.com/hostbook?v=profit` |
| `out/hostbook-ad3-calendar-website.mp4` | 18.5 s | Bookings in three places? → Airbnb and Booking.com calendar links feed one calendar → your own booking website, 0% commission, guests book on WhatsApp → caretaker sees only what you allow | `https://pandoratemplates.com/hostbook?v=book` |

**Long ads**

| File | Length | Story | Send clicks to |
|---|---|---|---|
| `out/hostbook-long1-day.mp4` | 60 s | A day with HostBook, hour by hour: 7 AM morning summary and Today screen → 9 AM WhatsApp check-in message filled in from the booking → 11 AM guest checks in from a link, Aadhaar checked → 1 PM caretaker's task list with repeating jobs → 4 PM new Airbnb, Booking.com and website bookings arrive → 7 PM add the plumber's bill, profit updates → 10 PM police register and Form C | `https://pandoratemplates.com/hostbook?v=book` |
| `out/hostbook-long2-guest-ids.mp4` | 49 s | Is your guest register still on paper? → you choose the check-in fields (ID photos, address, nationality, every adult) → wrong Aadhaar caught, fixed, PAN/voter ID/licence/passport checked too → "Ask guest to fix" a blurry photo → ID photos private (10-minute links) and deleted on time → returning guest spotted by phone → police register and Form C | `https://pandoratemplates.com/hostbook` |
| `out/hostbook-long3-direct-bookings.mp4` | 49 s | What if more guests booked you direct? → your own booking website, 0% commission → guest sends a WhatsApp enquiry with dates filled in → it sits in one calendar with Airbnb and Booking.com → profit per listing → statement and Excel for your CA → works on your phone, even offline | `https://pandoratemplates.com/hostbook?v=website` |

Each link's `?v=` picks the landing-page headline (`lib/adVariants.ts`) that matches the ad's end card, so the page says what the ad promised.

**Specs:** 1080 × 1920 (9:16), 30 fps, H.264; about 3.5 MB per short ad and 9–12 MB per long one. The words are on screen, so every version works with the sound off.

**Versions with sound:** each ad also comes as `out/hostbook-<ad>-voice-sfx.mp4`, with a voiceover and sound effects. It's loudness-normalised to −14 LUFS, the level Instagram, Facebook and YouTube play at. Effects-only (`-sfx`) and voice-only (`-voice`) versions take about 20 seconds to make (see [Sound](#sound)); they aren't kept in git.

**Honesty:** every screen is either the real app (`public/hostbook/shots/`) or built to match it, with the same demo guests and numbers. Each scene is labelled *demo guest*, *demo numbers* or *the real app · demo data*. Only features the landing page already promises are shown. No prices are shown, because they're set in the admin and can change.

## How-to video

`out/hostbook-howto.mp4` (silent) and `out/hostbook-howto-voice-sfx.mp4`: **86 s, 1920 × 1080 (16:9)**, for YouTube, the landing page, onboarding emails and WhatsApp. It follows the app's own welcome steps, from sign-up to the booking website:

1. Create your account · 2. Add your listing · 3. Sync your Airbnb calendar · 4. Send the check-in link · 5. Your guest checks in online (on the guest's phone) · 6. Guests and police register · 7. Add your caretaker · 8. Set up regular tasks · 9. Track expenses and profit · 10. Publish your website

Each step shows its title, the buttons to tap (*More › Team › Add person*), and the voiceover line as on-screen text, so it works muted too. A finger marks every tap, and a close-up card magnifies each field as it's typed in.

**These are real screens.** `howto/capture.cjs` drives the actual app (`npm run dev`) in a 390 × 844 phone-sized browser and saves a screenshot after each tap and typing burst (`howto/shots/`, with `manifest.js` listing taps and close-ups). The API behind it is the real `app/api/hostbook` code running on the test suite's in-memory database (`howto/demo-api.run.ts`), so nothing touches the live database. Three things are stand-ins: emails aren't sent (the sign-in code comes back in development), a made-up Airbnb calendar feed supplies three bookings, and Cloudinary uploads are kept in memory (the guest's ID is a "SPECIMEN · DEMO" card, `howto/demo-id.jpg`). Off camera, the script moves the demo account to the Pro plan (so no screen shows a locked feature) and adds two earlier December stays and the Airbnb payouts, so Guests and Money have something to show. The video says *demo account and data (Pro plan)* throughout.

Suggested text for YouTube or the landing page:
- Title: How to use HostBook: set up your homestay in 10 steps
- Description: A quick walk through HostBook, the guest register and booking app for homestay and Airbnb hosts in India. Create your account, add your listing, sync your Airbnb calendar, send guests a check-in link, print the police register, add your caretaker and tasks, track expenses and profit, and publish your own booking website. Free for 30 days, no card needed: https://pandoratemplates.com/hostbook (Shown with a demo account on the Pro plan; some features need a paid plan.)

To record it again (after the app changes):

```bash
npm ci                                                            # once
npm run dev                                                       # the app, port 3000 (needs PAYLOAD_SECRET and DATABASE_URI set to anything)
npx vitest run --config marketing/hostbook-ads/howto/vitest.config.mts   # demo API, port 3999; runs until stopped
node marketing/hostbook-ads/howto/capture.cjs                     # → howto/shots/ (about 3 minutes; needs port 443 free)
node marketing/hostbook-ads/render.cjs howto --sfx --voice       # → out/hostbook-howto*.mp4
```

The capture opens the app as `https://pandoratemplates.com` through a local TLS hop, so the check-in and website links on screen read like the real ones. Restart the demo API before each capture: it keeps its data in memory, and signing up twice with the same email is refused. Step text, timing and the voiceover are in `STEPS` at the top of `howto.html`; if you add or remove a step there, add or remove it in `capture.cjs` too.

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

**Long 1, a day with HostBook**
- Primary text: From the 7 AM summary to the 10 PM police register: WhatsApp messages filled in from the booking, online check-in with ID checks, your caretaker's task list, Airbnb and Booking.com bookings that arrive on their own, and real profit for every listing. One app, on your phone.
- Headline: Your whole hosting day, in one book
- Button: Sign up

**Long 2, guest IDs**
- Primary text: Choose what guests fill in, catch wrong Aadhaar numbers as they're typed, ask guests to fix just the blurry photo, and keep ID photos private and deleted on time. The police register prints in one tap and Form C details are ready to copy.
- Headline: Guest IDs and paperwork, done right
- Button: Sign up

**Long 3, direct bookings**
- Primary text: Get your own booking website with your photos, prices and free dates, with no commission and no booking fee. Guests enquire on WhatsApp, every booking sits in one calendar with Airbnb and Booking.com, and you see what each listing really earns.
- Headline: Your own booking website. No commission.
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

`node marketing/hostbook-ads/render.cjs --script` prints this table from the pages, so it's always current (`--script long` for just the long ads):

| Ad | id | Starts | Line |
|---|---|---|---|
| ad1-paperwork | `01-hook` | 0.2 s | Guest IDs on WhatsApp? There's an easier way. |
| ad1-paperwork | `02-checkin` | 3.6 s | Send a check-in link before they arrive. IDs are checked as they type. |
| ad1-paperwork | `03-register` | 8.6 s | Your police register prints in one tap. |
| ad1-paperwork | `04-form-c` | 12.35 s | Foreign guest? Form C details are ready to copy. |
| ad1-paperwork | `05-cta` | 15.7 s | HostBook. Try it free today. |
| ad2-profit | `01-hook` | 0.2 s | Sixty-nine thousand rupees came in. How much did you keep? |
| ad2-profit | `02-expenses` | 4 s | Add your cleaning, bills and repairs, and see your real profit. |
| ad2-profit | `03-listings` | 8.4 s | See it for every listing, for any dates. |
| ad2-profit | `04-statement` | 12.4 s | Then send your CA a clean statement. |
| ad2-profit | `05-cta` | 15.1 s | HostBook. Try it free today. |
| ad3-calendar-website | `01-hook` | 0.1 s | Bookings on Airbnb, Booking.com and WhatsApp? |
| ad3-calendar-website | `02-calendar` | 3.8 s | Paste your calendar links once, and every booking lands in one calendar. |
| ad3-calendar-website | `03-website` | 7.9 s | Your own booking website. Guests book direct, with no commission. |
| ad3-calendar-website | `04-caretaker` | 12.7 s | Your caretaker sees only what you allow. |
| ad3-calendar-website | `05-cta` | 15.4 s | HostBook. Try it free today. |
| long1-day | `01-hook` | 0.2 s | Two arrivals, two check-outs, three listings. Here's a day with HostBook. |
| long1-day | `02-summary` | 5.1 s | At seven, your morning summary: who's arriving, who's leaving, what's due. |
| long1-day | `03-profit` | 10.1 s | Plus your profit so far this month. |
| long1-day | `04-whatsapp` | 12.4 s | Pick a WhatsApp message, and the guest's name, check-in time and Wi-Fi fill in from the booking. |
| long1-day | `05-checkin` | 20.4 s | Guests fill in their details and ID photos from a link. Aadhaar numbers are checked as they type. |
| long1-day | `06-tasks` | 28.4 s | Your caretaker gets today's cleaning and tasks on their own phone. Regular jobs come back on schedule. |
| long1-day | `07-bookings` | 35.4 s | Airbnb and Booking.com bookings sync in by themselves, and you get a notification. |
| long1-day | `08-expense` | 41.4 s | Paid the plumber? Add it in seconds, and your profit updates. |
| long1-day | `09-register` | 48.4 s | At night, print the police register, with Form C details ready for foreign guests. |
| long1-day | `10-cta` | 54.6 s | HostBook. Your whole day, in one book. Try it free today. |
| long2-guest-ids | `01-hook` | 0.2 s | Is your guest register still a notebook and a pile of WhatsApp photos? |
| long2-guest-ids | `02-fields` | 5.1 s | Choose what guests must fill in: ID photos, address, nationality, even for every adult. |
| long2-guest-ids | `03-checked` | 11.3 s | Aadhaar has to be twelve valid digits, and PAN, voter ID, driving licence and passport numbers are checked too. |
| long2-guest-ids | `04-fix` | 18.9 s | Blurry photo? Ask the guest to fix just that part. Their link opens again, already filled in. |
| long2-guest-ids | `05-private` | 26.4 s | ID photos stay private, open through links that expire in ten minutes, and are deleted on time. |
| long2-guest-ids | `06-returning` | 32.9 s | Returning guests are spotted by phone number, with no need to send their ID again. |
| long2-guest-ids | `07-register` | 37.9 s | Print the police register for any dates, and copy Form C details, with a reminder. |
| long2-guest-ids | `08-cta` | 44.2 s | HostBook. Paperwork, sorted. Try it free today. |
| long3-direct-bookings | `01-hook` | 0.2 s | What if more of your guests booked you direct? |
| long3-direct-bookings | `02-website` | 4.9 s | Get your own booking website, with your photos, prices and free dates. No commission, no booking fee. |
| long3-direct-bookings | `03-enquiry` | 12.4 s | Guests send an enquiry on WhatsApp with their dates filled in, and you get a notification. |
| long3-direct-bookings | `04-calendar` | 18.4 s | Direct bookings sit in one calendar with Airbnb and Booking.com, which sync in on their own. |
| long3-direct-bookings | `05-money` | 25.4 s | Then see what each listing really earns: income, expenses, occupancy and nightly rate. |
| long3-direct-bookings | `06-statement` | 32.4 s | Download a statement or an Excel file for your CA. |
| long3-direct-bookings | `07-offline` | 37.4 s | It works on your phone, even offline. No card needed, and no auto-renewal. |
| long3-direct-bookings | `08-cta` | 43.9 s | HostBook. Your own booking website. Try it free today. |
| howto | `00-intro` | 0.35 s | Here's how to set up HostBook, step by step. |
| howto | `01-account` | 3.95 s | First, create your account. Add your business name, phone and email, then enter the code we email you. |
| howto | `02-listing` | 12.55 s | Next, add your listing: its name, the price per night, and the wifi details your guests will get. |
| howto | `03-calendar` | 20.15 s | In Calendar sync, paste your Airbnb calendar link and save. Tap Sync now, and your bookings come in on their own. |
| howto | `04-send` | 28.75 s | Open a booking and tap Send. Pick Check-in link, and WhatsApp opens with the message ready. |
| howto | `05-guest` | 35.95 s | Your guest fills in their details and ID on their own phone. ID numbers are checked before the form is sent. |
| howto | `06-register` | 45.35 s | Their details land in Guests and in your police register, ready to print or download. |
| howto | `07-team` | 52.55 s | Add your caretaker with their email. They see only what you allow. |
| howto | `08-tasks` | 59.15 s | Set up regular jobs, like AC service every three months, and choose who does them. |
| howto | `09-money` | 66.55 s | Add expenses as they happen. Money shows your income, expenses and profit. |
| howto | `10-website` | 73.35 s | Finally, publish your own booking website. Guests see your free dates and message you on WhatsApp. |
| howto | `11-end` | 81.5 s | That's it. Try HostBook free for thirty days. |

## Changing and re-rendering

Each ad is one HTML page (`ad1-paperwork.html` … `long3-direct-bookings.html`) with a `renderFrame(t)` function that draws the frame at `t` seconds. In the long ads, the `A` list at the top of the script sets when each scene starts. `base.css` and `lib.js` hold the shared look and animation helpers, `scenes.css` the scene pieces both short and long ads use (phones, cards, calendar, register…), and `fonts/` the brand fonts (DM Serif Display and Poppins, both under the SIL Open Font License).

```bash
node marketing/hostbook-ads/render.cjs                       # all six and the how-to video → out/*.mp4 (about 15 minutes)
node marketing/hostbook-ads/render.cjs short                 # the three short ones (about 2 minutes); `long` for the long ones
node marketing/hostbook-ads/render.cjs ad2-profit            # one ad
node marketing/hostbook-ads/render.cjs ad2-profit --still 1,6.5,10   # PNG stills to check a change
```

Needs Playwright with Chromium and `ffmpeg` (plus Python for sound, above). To preview while editing, open a page in a browser and run `renderFrame(5)` in the console.
