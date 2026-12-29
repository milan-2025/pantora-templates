# Pandora HostBook (Airbnb / homestay host tool)

Guest register with IDs, bookings and calendar, online guest check-in, regular tasks, income & expenses, reports, police register and Form C, for hosts with one or many listings.

## Addresses
| What | URL |
|---|---|
| Landing page & plans | `/hostbook` |
| The app (sign up, sign in, everything) | `/hostbook/app` (`?signup=1` opens "Create account") |
| Guest check-in link (one per booking) | `/hostbook/c/<code>` |
| From the Pandora Stays host portal | "HostBook" button → `/hostbook/app?via=stays` (signs in with the Stays session, Stays plan free) |
| Calendar link for booking sites | `/hostbook/icalendar/<token>.ics` |
| Booking website (public) | `/h/<name>` (host home) and `/h/<name>/<listing>` (one place, with free dates and the WhatsApp enquiry box) |
| API | `/api/hostbook/<path>` (one route file) |

## Landing page (`/hostbook`)
- Code: `app/(hostbook)/hostbook/page.tsx`; plans and prices are read live from **HostBook plans**.
- The free plan is a trial: the page says "Free trial, ₹0 for 30 days" (from `freeTrialDays`), after which the app pauses until the host picks a plan. Nothing is deleted.
- The screenshots in `public/hostbook/shots/` (today, money, guests, calendar) were taken from a demo account filled with made-up data ("Pine View Stays"). Retake them the same way if the app's screens change; never use real guests' data.
- Plan cards list only what each plan adds ("Everything in X, plus:"); the full table is under **Compare every feature**.

## Admin (`/admin` → HostBook)
- **HostBook plans**: add, rename, hide or reorder plans. Each has a price (₹ a year), listings, staff, how long ID photos are kept, and a tick list of features. Changes apply straight away; removing a feature only locks it (data stays). The four starting plans (Free, Starter, Pro, Business) are created the first time HostBook runs. Live on 4 Dec 2026: Free (1 listing), Starter ₹999 (3 listings), Pro ₹2,499 (8 listings), Business ₹5,999 (25 listings) a year.
- **Host accounts**: one per host. Give a plan by hand by picking it and an end date. Staff and extra listings are here too.
- **HostBook settings**: how long the Free plan lasts (`freeTrialDays`, 30 by default; after that the account is locked until a plan is bought; 0 makes Free a lasting plan), price of an extra listing, which plan Stays hosts get free (`starter`), renewal reminder days, WhatsApp number, offer line.
- **Coupon codes**: product deal type "HostBook plan" (one plan or all).

## Booking website (/h/<name>)
- **Host side:** HostBook → More → **Website** (owner only). Pick the address, name, one line, about, WhatsApp number, Instagram and a cover photo, then **Save and publish**. Each listing has a **Show** tick and **Edit listing**.
- **One listing editor** (Listings, or Website → Edit listing), in tabs: **Basics** (name, one line, description, city, area, nightly and weekend price, check-in/out, private address, "Show on my website"), **Photos & videos**, **Details** (guests, bedrooms, beds, bed layout, bathrooms, up to 6 highlights, amenities, optional rooms), **House rules** (rules text plus pets, smoking, couples, families, parties, early check-in, late check-out, ID needed), **Location**, **Calendar sync**, **Guest info & running** (Wi-Fi, checklist, guidebook, owner, GST).
- **Photos & videos:** up to 40 photos (10 MB each) and, on plans with the **videos** feature, 5 videos (100 MB each). Many at once, drag and drop, progress bars, reorder (drag or arrows), Make cover, captions, and a room for each photo when the host turns on "Group my photos by room". Videos are on every paid plan: **videos** (and **emailImport**) were ticked on every paid plan in /admin once, when the feature shipped (remembered in HostBook settings, so unticking it later sticks).
- **Location:** the host drops a pin (tap the map, drag it, or "Use my Google Maps link") and chooses what guests see: **Approximate area** (default: the pin is moved 250–650 m, the same way every visit, with a ~1 km circle; the real spot never leaves the server), **Exact location**, or **Don't show a map**.
- **Guest side** (`/h/<name>/<listing>`, built from the Pandora Stays page parts): photo grid with **Show all photos**, phone swipe carousel with arrows and a counter, full-screen viewer, room-by-room photo tour, videos, highlights, rooms and space, amenities, house rules, map, the two-month calendar and WhatsApp box (weekend nights priced at the weekend price), and a price bar at the bottom on phones. The host home page cards swipe through up to 8 photos. Booked nights (bookings that are not cancelled, including synced Airbnb / Booking.com ones) are crossed out; only dates leave the server. **Send enquiry on WhatsApp** opens WhatsApp with the dates, guests and name filled in, and the host gets a HostBook notification. No online payment and no booking fee.
- **Never public:** exact address, the real map pin (unless the host picks Exact), Wi-Fi, guidebook, money, owner/GST details, guests and who booked (`publicListing` in `lib/hostbook/site.ts` is a whitelist).
- **Every plan** gets a website. Plans with the **branding** feature (Business) drop the "Made with HostBook" line and can show their logo.
- Photos and videos upload straight to Cloudinary (`hostbook-site/<hash>/`, public); only files from our Cloudinary account are shown. Addresses are unique, and words like `admin` or `hostbook` are reserved. Live sites and their places are in `/sitemap.xml`.
- Data: account fields `siteSlug` and `site`; listing fields `onSite`, `headline`, `description`, `photos`, `videos`, `media` (caption and room per file), `roomsOn`, `rooms`, `highlights`, `price`, `priceWeekend`, `maxGuests`, `bedrooms`, `beds`, `bedConfig`, `bathrooms`, `amenities`, `area`, `policies`, `geo` (private pin), `mapMode`. Tests: `tests/hostbook-site.test.ts` and the "HostBook booking website" part of `tests/hostbook-api.test.ts`.

## Calendar links for other sites (iCal export)
Listings → a listing → **Calendar sync** has two parts: **Bring bookings in** (paste Airbnb's, Booking.com's and other sites' links, up to 10 per listing: `MAX_CALENDARS` in `lib/hostbook/core.ts`) and **Send your dates out** (HostBook's own links, to paste into them). Owner only, on every plan with the `ical` feature. Dates booked or blocked in HostBook then close on the other sites, and a booking on one site closes the rest.
- **Which link goes where**: one link per listing for Airbnb (all Airbnb listings of the same flat) and every other site, plus a separate link for each connected calendar that isn't Airbnb's (Booking.com, Agoda…). Sites like Booking.com mark booked and closed dates alike (`CLOSED - Not available`), so their own dates are left out of their own link. Otherwise a booking cancelled there would stay closed for ever, held shut by our copy of it.
- **What is sent**: every booking and blocked date that isn't cancelled, joined into closed stretches, up to 3 years ahead; check-out day stays free. Only dates: no names, phones, money, notes or listing name.
- **What isn't**: Airbnb's `Not available` dates (host blocks, preparation time, advance notice, the end of its booking window, and dates it copied from us). They stay on that Airbnb listing and show in HostBook as blocked. Airbnb's real bookings say `Reserved` and are always sent.
- **No doubles**: each link remembers what it last told the site (`runs`, and `gone` for nights it stopped sending). A closed date that a site shows only because we sent it isn't added as a second booking; one that is part ours, part the site's is cut to the site's part. If a site still shows a date 6 hours after we stopped sending it, it is the site's own and is added and sent on. A link nobody has read for 48 hours explains nothing. Logic: `lib/hostbook/calendarOut.ts` and `withoutOurs` in `lib/hostbook/server.ts`.
- **How fast**: HostBook's side is current the moment a booking is saved (bookings made on other sites: within 5 minutes, see Scheduled job). Each site then reads the link on its own schedule: Airbnb every 3 hours (its help page; it also has a Refresh button), Agoda "several times a day" (its partner page), Vrbo every 30 minutes in its app (its help page), Booking.com about every 2 hours (hosting guides; its own help page couldn't be opened in December 2026). No official page was found saying MakeMyTrip or Goibibo take calendar links. **Until a site has read the link, a double booking is possible**, and the app says so.
- **Links between other sites**: hosts who linked Airbnb and Booking.com (or two Airbnb listings) straight to each other should remove those links once HostBook's are in. HostBook can't see that circle, so a cancelled date can stay closed.
- **Address rules**: Airbnb wants the link to end in `.ics` and Vrbo wants `icalendar` in it. It is outside `/api` because robots.txt closes `/api`. Errors answer 404/429/503, never an empty calendar, which would open booked dates. In the same way, a calendar we read that isn't a calendar (an error page) counts as a failed sync and cancels nothing.
- **New links / Turn off** stop the old links at once. A locked account's links keep working, so its booked dates don't open. HostBook's own link can't be pasted under Bring bookings in.
- **Data**: `hb_items`, one `kind: "calout"` document per listing (`cal:<listing id>`), never sent to the app. Synced bookings carry `icalBlock` (true = the site showed a closed date, not a named booking). API: `POST calendar/links` with `listingId` and optional `action` (`new`, `on`, `off`). Tests: `tests/hostbook-calendar.test.ts`, with pretend Airbnb and Booking.com sites that read our link while we read theirs.

## Booking emails (Airbnb)
Paid plans (feature `emailImport`). The host forwards Airbnb's emails to a private address `b-<code>@in.pandoratemplates.com` (More → **Booking emails**, with Gmail/Outlook steps; Gmail's forwarding confirmation shows up there by itself: a code in older emails, a **Confirm in Gmail** link in newer code-less ones, kept only when Cloudflare verified it came from google.com). Live since 29 Nov 2026 (checked 4 Dec 2026: the `in.pandoratemplates.com` MX records still point to Cloudflare): Cloudflare routing and the Worker are deployed, and the first host account forwards Airbnb mail with the Gmail filter `from:(@airbnb.com) subject:(reservation OR booking OR request)`. Cloudflare Email Routing receives mail for `in.pandoratemplates.com` and the Worker in `cloudflare/hostbook-mail` posts it to `/api/hostbook/inbound` (secret `HOSTBOOK_MAIL_SECRET`, or `CRON_SECRET`). Setup: `cloudflare/hostbook-mail/README.md`.
- **Read** (`lib/hostbook/mail.ts`, tested on real Airbnb layouts in `tests/fixtures/airbnb`): "Reservation confirmed" (guest name, dates, adults/children, guest total, taxes, host service fee, payout, code, Airbnb listing number), "Pending: Reservation Request" (notice with guest, dates and potential payout), "Canceled/Cancelled: Reservation HM…" (cancels), "Reservation updated" (logged; calendar sync brings new dates). Message digests, reminders and anything without an HM… code are skipped.
- **Matched** (`lib/hostbook/mailbox.ts`) by confirmation code (calendar sync saves it from the iCal description), then by dates. A confirmation for a booking HostBook doesn't have yet creates it on the listing whose Airbnb calendar link has the email's listing number (or that the host picked before, or whose name is in the email); calendar sync later links to it instead of adding it twice.
- Fields are filled only when empty or still holding the last email's value, so the host's own edits stay. Emails Cloudflare can't verify as airbnb.com (DMARC), or that can't be placed, wait under "Needs a look". Log kept 30 days.
- **What Airbnb sends nowhere:** the guest's full phone number and the income tax it holds back are only on Airbnb's own booking page. An Airbnb booking with a code and no number yet shows **Get number from Airbnb**, which opens `airbnb.com/hosting/stay/<code>`; the host copies the number and pastes it (HostBook never reads Airbnb's pages itself). It warns when the number doesn't match the last 4 digits from calendar sync, and is hidden from 2 days after checkout, when Airbnb hides the number too. The tax goes in the booking field `taxHeld` ("Income tax held back"): the booking shows what reaches the bank, while reports and statements keep using the full payout. Logic: `airbnbStayUrl`, `wantsAirbnbPhone` and `bankPayout` in `lib/hostbook/core.ts`.

## Quick check-in
**Quick check-in** (Today, Guests and on a booking; every plan) is for a guest at the door: a name, a phone number, ID photos, Save. **Everything is optional, the IDs too**; a phone or ID number that is typed must still be a valid one. The screen is `components/hostbook/screens/QuickCheckin.tsx`; the rules are in `lib/hostbook/quick.ts`.
- **Guests**: the main guest's card is always there; "Add another guest" adds one without an ID.
- **Photos**: take or upload up to 12 guests' IDs together, one guest per photo (guests without a photo first). The back of an Aadhaar joins its front by itself; "Add back photo" or "This is the back of the ID above" does it by hand.
- **Reading the ID** happens on the host's own device (`components/hostbook/readId.ts`, Tesseract; the photo isn't sent anywhere to be read). It fills in name, ID type and number, and saves age, gender and nationality when it finds them. It reads Aadhaar, PAN, voter ID, driving licence and the two lines at the bottom of any passport. A number is only filled in if it passes the same check as the check-in form. PDFs aren't read. **Skip** stops it.
- **The reader's files** are in `public/ocr/<version>/` (about 7 MB, downloaded once per device, cached for a year). The version must match `tesseract.js` in `package.json`: when updating it, copy `worker.min.js` from `tesseract.js/dist` and `tesseract-core-simd-lstm.wasm.js` from `tesseract.js-core` into a new folder and change `FILES` in `readId.ts`. `eng.traineddata.gz` is `4.0.0_best_int` from `@tesseract.js-data/eng`.
- **Saved to**: the booking that arrived today or last night and has no ID yet is suggested (not one already saved here without an ID, so the next walk-in isn't added to it); or any stay here now or arriving tomorrow; or a new **Walk-in** booking for the chosen nights, from today or a past check-in date (back-dated stays). If those dates already have a booking, "Add to that booking" uses it instead of making a second one.
- **Nobody is added twice**: the same ID number, the same phone with a matching name, or the person the booking is under is updated instead. "Someone else" adds a new guest. Do-not-host guests are pointed out before saving.
- **Skipped details**: without a name the guest is saved as "Guest 22 Dec". Guests with no name or ID number keep `needsDetails: true` and show **Add details** on Today, the Guests list and the booking until both are filled in (by the host, or by the guest through the check-in link). When nothing is missing and the guest hasn't sent a form, the booking is marked "Details OK".

## Filling in forms from an ID
The same on-device reading is on the normal forms: **New / Edit booking** and **New / Edit guest** ("Fill in from an ID", `components/hostbook/IdScan.tsx`; the photos are saved to the guest with the form) and the guest's **online check-in** (when they add their ID front or back). Rules in `lib/hostbook/quick.ts` (`fillFromId`, `applyId`, `undoFill`):
- Only empty fields are filled; anything typed stays. Removing or replacing a photo takes back what it filled in. An ID in another name than the one typed is pointed out.
- **Booking**: an ID number already on file picks that guest instead of adding them again. For a guest on file, age, gender and nationality are only added when missing.
- **Online check-in**: which fields and photos guests must send is still set by the host (Settings → Check-in form).

## Check-in form
- **Required fields**: the host picks them in the app (Settings → Check-in form): phone, email, address, city, nationality, gender, age, ID type & number, ID photo front/back; for the main guest or every adult. Default: phone, ID number, ID front photo. Name is always required. Stored on the host account (`checkinRequired`, `checkinAllGuests`).
- **How many guest IDs are needed**: Settings → Check-in form → "Guest IDs needed before the form can be sent": All guests (default), Main guest only, or First 2–10 guests. It covers the ID fields (ID type & number, ID photos); guests after that number see "ID optional" and can send the form without one (any ID they do type is still checked). Stored as `checkinIdGuests` (0 = all guests). This is the default; the booking screen has the same choice next to the check-in link for that one booking (booking field `idGuests`, blank = use the default).
- **Format checks** (`lib/hostbook/core.ts` → `checkId`, `checkPhone`, `checkEmail`, `checkGuest`), the same on the guest form, the host's guest editor and the server:
  - Aadhaar: 12 digits, can't start with 0/1, Verhoeff check digit; saved as `1234 5678 9012`.
  - PAN: `ABCDE1234F`. Voter ID (EPIC): `ABC1234567`. Driving licence: state code + 2 digits + 9–14 characters.
  - Passport: Indian `A1234567`, foreign 6–9 letters/digits.
  - Phone: Indian mobile (10 digits starting 6–9, +91/0 allowed), or + country code.
  - Email: basic format check.
- **Fixing details**: guests can change their details until the host approves them. The host can tap "Ask guest to fix" on a booking, pick the items and add a note. The booking goes to `checkinStatus: "changes"`, and the guest's link opens again pre-filled (ID numbers masked; a blank ID keeps the saved one) with the items marked. A new photo of a side replaces the old one.
- A returning guest matched by phone is updated (not duplicated), and doesn't need to resend an ID the host already has.

## Profit for each listing
Money → By listing shows every listing side by side (income, expenses, profit, margin, occupancy), plus a "Not linked to a listing" row when needed so the rows add up to the total. Tapping a listing opens its own report at `#money/<listing id>`: the figures, month by month, expense categories, booking sources, PDF and Excel, and an income & expense ledger (every booking, other income, expense and repair, oldest first, with the profit so far after each; new income or expenses can be added from it). The Listings screen links to the same report. Bookings count for the nights inside the dates. Expenses and repairs with no listing are split evenly between listings that aren't archived. Archived listings show only when they had money in or out in the period. Occupancy, charts and PDF/Excel need the `reports` feature (Excel also `export`). Logic: `buildReport` and `reportEntries` in `lib/hostbook/core.ts`.

## Account statement
Money → Statement: every booking payout (on its check-in date), other income, expense and paid repair, oldest first. It shows money in, money out, a running balance from an opening balance, and a closing balance. Filters: dates, listing (shared expenses only under All listings), in/out, and search. PDF and Excel (Excel needs the export feature). Logic: `buildStatement` in `lib/hostbook/core.ts`.

## Notifications (instead of most emails)
- Stored in `hb_items` as `kind: "notice"` (to the owner, or to staff with a given permission), shown under the bell and on the Today screen, cleared after 60 days. Read state is per person.
- **Phone notifications**: web push with no payload. Keys are in HostBook settings (hidden fields, made automatically). Subscriptions are in the MongoDB collection `hb_push`. The app's worker (`/hostbook-sw.js`) asks `/api/hostbook/push/latest` what to show. Free: no SMS or email cost. Pushes go out the moment something happens (guest check-in details, website enquiry, a booking someone else on the team adds or cancels, payment) and are sent as high urgency so a sleeping phone shows them straight away. Synced Airbnb/Booking.com bookings are pushed as soon as the cron sync finds them.
- What makes a notification: guest details sent or updated, new or cancelled synced bookings, the 7 AM "today" summary (check-ins and check-outs; tasks due and low stock), plan ending, payment done.
- **Emails still sent**: sign-in codes, password changes, staff invitations, payment confirmations, plan-ending reminders, and the morning summary only if the owner turns it on (off by default).

## Where data lives
- Plans, accounts and sign-in codes: Payload collections `hostbook-plans`, `hostbook-accounts`, `hostbook-logins`.
- Everything a host enters (listings, bookings, guests, expenses, tasks…): MongoDB collection `hb_items` (one document per record, `acct` = account id). Deleted records leave a small `deleted: true` marker so other devices drop them on sync.
- **Guest ID photos**: existing Cloudinary account, folder `hostbook-ids/<hash>/`, uploaded as `type: authenticated` (no public URL). They're opened only through `private_download_url` links that expire after 10 minutes, and deleted by the daily job after the plan's keep time. Receipts and damage photos go to `hostbook-files/<hash>/`. No new env vars.
- **Viewing, downloading and deleting IDs**: on a guest, "View" shows the files; tap a photo for full screen (arrow keys move between photos), and each file has its own download. "Download all" gives one .zip (built on the server from the private links, `POST ids/zip`), "Delete all" removes every ID file now. On the Guests list, "Select" lets the host pick up to 50 guests and View IDs (`POST ids/links-many`), Download them as one .zip (one folder per guest), or Delete their ID files (`POST ids/remove-many`); the guests and their written ID details stay.
- **Front and back in one image**: a tick under the ID upload buttons (host app and guest check-in form). The photo is saved under "front" with `both: true` and counts for the back too, so a required back photo isn't asked for again.

## Scheduled job (Hostinger cron)
**Status: set up on Hostinger (29 Nov 2026), every 5 minutes.** Checked 4 Dec 2026: the address is live and refuses calls without the secret (401).

`/api/hostbook/cron` with `Authorization: Bearer <CRON_SECRET>`. Run it **every 5 minutes** (`*/5 * * * *`): Airbnb and Booking.com can't push bookings to us, so this is how quickly a new or cancelled booking reaches the host's phone. A run that starts while the last one is still going skips the sync instead of doing it twice.

**Setting it up** (only needed again on a new server)
1. hPanel → Websites → pandoratemplates.com → **Node.js → Environment variables**: add `CRON_SECRET` (a long random text) if it isn't there, then rebuild.
2. hPanel → **Advanced → Cron jobs** → Custom command, every 5 minutes:
   `curl -s -H "Authorization: Bearer <CRON_SECRET>" https://pandoratemplates.com/api/hostbook/cron`
3. Check: /admin → HostBook settings → **Scheduled job last ran** should update every 5 minutes. Opening `https://pandoratemplates.com/api/hostbook/cron` in a browser says `CRON_SECRET is not set…` (503) when the variable is missing, or `Not allowed…` (401) when it is set (the browser sends no secret).

**If the cron job stops** calendars still sync, just not on their own in the background: hosts can tap **Sync now** (Today, Bookings, Calendar, and the listing's Calendar sync tab, with "Synced N min ago" beside it), and opening the app syncs calendars that are more than 15 minutes old. Push notifications for new Airbnb / Booking.com bookings need the cron job.

- Every run: Airbnb / Booking.com calendar sync for every listing with links.
- First run each day (India date): delete expired ID photos, add repeating expenses, make cleaning checklists for today's check-outs, send the morning email (check-ins, check-outs, tasks due, low stock) to owners and staff, plan-ending reminders.
- `?daily=1` forces the daily part.

## Payments
Razorpay like the other apps: `checkout` → Razorpay → `checkout/verify`; the webhook also confirms HostBook orders. Upgrades pay the difference and keep the end date; renewals add a year; moving to a cheaper plan waits until the current one ends.

## Tests
`tests/hostbook.test.ts` (reports, iCal, plans, coupons), `tests/hostbook-site.test.ts` (booking website), `tests/hostbook-ids.test.ts` (ID files), `tests/hostbook-quick.test.ts` (quick check-in: reading IDs, matching guests and stays), `tests/hostbook-mail.test.ts` (booking emails), `tests/hostbook-calendar.test.ts` (calendar links for other sites) and `tests/hostbook-api.test.ts` (the real API with an in-memory database: sign-up, limits, check-in, staff permissions, payment, admin plan changes, daily job).
