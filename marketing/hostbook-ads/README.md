# HostBook video ads

Three vertical video ads for HostBook, ready for Instagram/Facebook Reels and Stories, YouTube Shorts and WhatsApp Status.

| File | Length | Story | Send clicks to |
|---|---|---|---|
| `out/hostbook-ad1-paperwork.mp4` | 18.5 s | ID photos in WhatsApp, register on paper, Form C at midnight → check-in link with Aadhaar checked as it's typed → police register printed in one tap → Form C details ready to copy, with a 24-hour reminder | `https://pandoratemplates.com/hostbook` |
| `out/hostbook-ad2-profit.mp4` | 18 s | ₹69,300 came in, but how much did you keep? → cleaning, bills and repairs drop into the ledger, leaving the real profit → the Money screen, per listing and any dates → a statement and Excel for your CA | `https://pandoratemplates.com/hostbook?v=profit` |
| `out/hostbook-ad3-calendar-website.mp4` | 18.5 s | Bookings in three places? → Airbnb and Booking.com calendar links feed one calendar → your own booking website, 0% commission, guests book on WhatsApp → caretaker sees only what you allow | `https://pandoratemplates.com/hostbook?v=book` |

Each link's `?v=` picks the landing-page headline (`lib/adVariants.ts`) that matches the ad's end card, so the page says what the ad promised.

**Specs:** 1080 × 1920 (9:16), 30 fps, H.264 + a silent AAC track, about 3.5 MB each. They're muted by design and the words are on screen, so they work with the sound off. On Meta you can add a track from the Sound library when you build the ad.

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

## Changing and re-rendering

Each ad is one HTML page (`ad1-paperwork.html`, `ad2-profit.html`, `ad3-calendar-website.html`) with a `renderFrame(t)` function that draws the frame at `t` seconds. `base.css` and `lib.js` hold the shared look and animation helpers, and `fonts/` holds the brand fonts (DM Serif Display and Poppins, both under the SIL Open Font License).

```bash
node marketing/hostbook-ads/render.cjs                       # all three → out/*.mp4 (about 2 minutes)
node marketing/hostbook-ads/render.cjs ad2-profit            # one ad
node marketing/hostbook-ads/render.cjs ad2-profit --still 1,6.5,10   # PNG stills to check a change
```

Needs Playwright with Chromium and `ffmpeg`. To preview while editing, open a page in a browser and run `renderFrame(5)` in the console.
