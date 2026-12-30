# Pandora Templates website

The full pandoratemplates.com site: a multi-product homepage, animated product sales pages (such as `/wedding-planner-spreadsheet`), pages the owner builds in the admin (such as `/contact`, `/terms` and `/refund`), a blog, checkout with promo codes and affiliate commissions, and a **WordPress-style admin at `/admin`**, so day-to-day changes need no developer.

**Stack:** Next.js 16, Payload CMS 3 (the admin), MongoDB Atlas, Cloudinary for uploads, Tailwind CSS v4, Motion, Brevo (email).

## Live status

Each row says when it was last checked. Re-run `node scripts/check-live.cjs` (or the "Live site check" workflow) to refresh it.

| Check | Result |
|---|---|
| Live site | Up on Hostinger (hcdn) on 17 Dec 2026. The last full check of which commit runs there was 4 Dec 2026 (`3239299`, PR #66); `main` has moved on since (PR #122 on 17 Dec). |
| Every page in a real browser (`node scripts/check-live.cjs`) | 4 Dec 2026: all 96 pages opened without errors: homepage, category pages, every app landing page, free tools, legal pages, all blog posts, Stays and the public HostBook sites. |
| CI on `main` | 4 Dec 2026: green: type check, lint, tests, built apps match their sources, seed and production build. |
| Tests (`npm test`) | 17 Dec 2026: 925 tests in 93 files, all passing. |
| Pull requests and issues | 4 Dec 2026: none open. |
| "Live site check" workflow (`.github/workflows/live-check.yml`, every 3 hours) | Added 4 Dec 2026; GitHub had not started a scheduled run yet. Start one by hand from **Actions → Live site check → Run workflow** to confirm it works. |
| Scheduled jobs | 4 Dec 2026: all five cron addresses answer and refuse calls without `CRON_SECRET` (401), as they should. See "Hosting" below. |
| HostBook booking emails | `in.pandoratemplates.com` MX records point to Cloudflare Email Routing. |
| Old addresses | `/wedding_planner` and `/workout_challenge` redirect (308). `/crm-software.html` and `/real-estate-crm.html` show the page itself instead of redirecting, because Hostinger serves files from `public/` before the app sees the request. |
| Live prices (set in the admin) | Planner: free trial 31 days (100 guests, you + 2 family members), Family ₹1,999, Grand ₹4,999, Planner + Invite ₹2,499, Shaadi Pack ₹4,499. LeadFlow CRM: Starter ₹499/month, Growth ₹999/month. HostBook: Free (30-day trial), Starter ₹999, Pro ₹2,499, Business ₹5,999 a year. Photo galleries: see `docs/photos/README.md`. |

---

## How to edit your site (for the owner)

Log in at **pandoratemplates.com/admin**. Every change is live a few seconds after you click **Save** or **Publish**.

| I want to… | Go to |
|---|---|
| Change text, prices or images on the wedding planner page | **Shop → Products → The Wedding Planner Sheet**. Each tab (Hero, Pain points, Product tour, Feature highlights, FAQ…) is one section of the page. |
| Change the animated spreadsheet for a product | Product → **Sheet preview** tab: set the file name and formula line, then add up to 5 **Sheet tabs**. Each tab can have big numbers, a table (one row per line, cells separated by `\|`, or paste from Excel), a progress bar and bar/donut charts; only the parts you fill in are shown. Words like Done, Paid, Pending or "In 3 days" in the last column become coloured tags. In **Product tour** and **Feature highlights**, "Sheet tab 1–5" picks which of these tabs to show. A product with no tabs yet shows its "What's included" list. |
| Run an offer or a quick-order bonus | Same product → **Offer** tab. **Offer price:** tick "Offer price is running", set the price, and optionally a fixed end date for everyone. **Quick-order bonus:** tick "Bonus is running", name it, attach the bonus file (or a link) and set the minutes (e.g. 15). Each visitor sees "Order in the next 14:32 to get … free"; orders placed in time get the bonus automatically, and the price never changes. Optionally set **Restart the timer after** (e.g. 1 minute, 1 day) to give a visitor a fresh countdown that long after theirs runs out; leave it empty to never restart. |
| Offer add-ons at checkout (upsells) | Product → **Upsells** tab → **Add Upsell**: pick another shop product, set its special price (₹) and an optional one-line pitch. Buyers see it as a tick-box card above the details form; ticked add-ons are added to the total, any promo code discounts the whole order, and the add-on's files are emailed and shown on the thank-you page. Add-on sales also count on that product's own sales counter and purchase popups. |
| Upload the file buyers get | **Shop → Product files**, then pick it in the product's "Download file" field. For more than one file or link, add rows under **More files & links** (each row: button text + a file, a link, or both). Buyers get them all on the thank-you page and in the email. |
| Make a new page (e.g. `/ultimateweddingplanner`) | **Content → Pages → Create new**. Set the slug (the page address), add sections with the **+** button, click **Publish**. |
| Edit the homepage | **Content → Pages → Home**. The **Our products (links)** section shows one tile per category, listing every app and product by itself; add your own cards to it to choose them instead. |
| Show numbers on the homepage (e.g. "1,200+ weddings planned") | **Content → Pages → Home → Hero → Numbers**: up to 4, each a number and a label. The strip stays hidden until you add one. Use only real numbers. The hero's **Show app screens** box shows three real app screens when the hero has no image. |
| Show customer reviews on an app page (planner, invite maker, photo sharing, workout, HostBook, CRM) | **Content → Reviews → Create new**: pick the app, the person's name, a short detail (e.g. *Bride · Jaipur*) and their words. Ticked reviews show on that app's page (the shortest one also appears as a one-line quote under the headline); the section stays hidden until there is one. Only use real words from real customers, with their permission. The planner also shows the testimonials under **Wedding planner → Landing page**. |
| Collect reviews from customers | Automatic: inside each app (planner, invite editor, photo dashboard, workout, HostBook, CRM) `public/pt-review.js` asks a signed-in person for stars and a line after they have used it on 4 different days (workout: also at a 7-day streak). "Not now" waits 30 days, "Don't ask again" stops it. Only someone signed in to that app can send one (the server checks the app's own sign-in, or the invite or gallery private key), and it is saved with that account's email, never a typed one. Answers land in **Content → Reviews** unticked, marked *From the app*, with the stars and email. Tick one to show it; reviews from the app only appear if the person ticked "You can show my words". |
| Give a blog post a cover image | Blog posts → (post) → **Cover image**. Posts without one get a cover from `content/blog-covers/` by the content release; to draw new covers in the same style, add the slug to `scripts/make-blog-covers.mjs` and run `node scripts/make-blog-covers.mjs`. |
| Email past sheet buyers an offer for the matching app | 1. **Shop → Affiliates → Create new**: a coupon code (e.g. SHEET500) with a product deal for the planner plans (and another for the workout plans). 2. **Settings → Past buyer offers**: put the codes in, write what each gives, tick the campaigns and **Sending is on**. 3. Open **/api/admin/buyer-offers** (logged in): see how many people each campaign will email, preview the email, **send a test to yourself**, then **Send today's batch now**. After that the daily job sends the next batch each day (up to the daily limit) until everyone has had it once. People who already use the app, or unsubscribed, are skipped. |
| Write a blog post | **Content → Blog posts → Create new** (it appears at `/blog/<slug>`) |
| Upload images or videos | **Content → Images & videos**, or straight from any image field |
| Show a sales counter | Product → **Offer** tab → **Sales counter**: tick "Show the sales counter". It counts real paid orders on the website (refunds excluded); add genuine earlier sales (WhatsApp/Instagram) under "Real sales made before this website". It stays hidden until it reaches the minimum you set. |
| Add an affiliate | **Shop → Affiliates → Create new**: name, code, customer discount %, commission %. Share `pandoratemplates.com/wedding_planner_sheet?ref=CODE` (old `/wedding_planner?ref=CODE` links still work: they redirect and keep the code); visitors from that link see the discounted price on the product page, and the code is applied automatically at checkout. |
| Contact people who tried or nearly bought a product | **📞 Follow-ups** in the menu. One list over every product: payments started but not finished, free trials, free time that ended and paid plans that ended. **WhatsApp**, **Email** and **Call** come with a ready message you can edit; the person then moves to **Waiting** and comes back after 3 days (or the date you pick). Anyone who pays leaves the list; sales made after you contacted them are under **Bought after contact**. |
| See what you owe affiliates | **💰 Affiliate earnings** in the menu. Pay them, then click **Mark as paid**. |
| Manage the online wedding planner (plans, trial, customers) | **Wedding planner** in the menu. See "Online wedding planner" below. |
| See orders | **Shop → Orders** |
| Read contact-form messages | **Inbox → Contact messages** (also emailed to you) |
| Change WhatsApp number, menu, footer links, Meta Pixel | **Settings → Site settings**. The footer's **Products** column fills itself in (every published product plus the planner, invite maker, stays and CRM); the footer links you add here appear under **Help**. |
| Add another admin | **Settings → Admin users** |

Tips:
- A page or post saved as **Draft** isn't visible to the public until you click **Publish**.
- Sections with no content are hidden automatically (e.g. Testimonials stays hidden until you add real reviews).
- If a section has no image uploaded, product pages show an animated spreadsheet preview instead.

---

## Stays: property inventory and sharing (`/stays`)

A permanent inventory of your own and collaborating hosts' properties, a public discovery site with search and a map, a host portal, and an admin dashboard that works offline on your phone. Every enquiry goes to your WhatsApp; host details, exact addresses, landing prices and margins never reach guests.

- Guests: **/stays** · Hosts: **/stays/host** · You: **/stays/admin** (same login as /admin)
- Setup, deployment, backups, costs, limitations and the admin guide: **[docs/stays/README.md](docs/stays/README.md)**
- No new environment variables (uploads need `CLOUDINARY_URL`).

---

## Online wedding planner (`/planner`)

The upgrade to the Excel planner: the same guest list, budget, vendors, payments, stay, transport, rituals, shagun and the rest, saved to the cloud, shared with family, on any phone.

### Landing page
First-time visitors to `/planner` (and every ad click) see a landing page: hero, features with real screenshots, family sharing, pricing (read live from **Planner plans**), FAQ and a sticky "Start free trial" button on phones. Signed-in customers skip it and go straight to their planner. Every "Start free" button goes to **`/planner/signup`**; "Sign in" goes to **`/planner/login`** (use these in ads, emails and WhatsApp). Old `/planner#signin` links redirect to `/planner/login`. Code: `planner-app/landing.js` and `landing.css`; screenshots in `public/planner/lp/`.

### How customers use it
1. They open **pandoratemplates.com/planner**, tap "Start free trial", type their email and get a 6-digit code (sent through Brevo, no passwords).
2. They start a **free trial**: an empty plan, the sample data, their filled-in Pandora Excel, or what they already typed on that device.
3. Everything saves automatically. Other devices and family members see changes within a few seconds; edits to different rows never overwrite each other.
4. **Upgrade** opens Razorpay from inside the planner. The plan switches as soon as payment is confirmed (also via the webhook).
5. The owner can invite family under **Sharing** (besides themselves: 2 people on the free trial, 3 on Family, 10 on Grand) ("Can edit" or "View only"). Each person signs in with their own email.
6. **Activity & Restore** shows who changed what, and can put the planner back to an earlier restore point (kept automatically every 30 minutes of editing, before imports and before deleting 5+ rows).
7. Every list has a **⚙ Columns** button: show/hide, rename, reorder, and add their own columns (text, number, date, dropdown, yes/no). Dropdown choices are editable under **Setup & Data**.
8. On phones, lists become tap-to-open cards; no sideways scrolling.
9. **Features** (Account menu) switches pages and tools on or off for the whole planner, with "Just the essentials", "Standard" and "Everything" presets. Switching off only hides a page; nothing is deleted. Every existing page is on by default; Wedding-day mode, Arrivals and the run sheet link start off.
10. **Contacts** is one phone book (family & team with phone numbers, vendors, hotels, transport, guests) with call and WhatsApp buttons. Every phone number in the planner has them too. Starred (⭐) contacts show first, in Wedding-day mode, in the Family Handout and on the shared run sheet.
   **⬆ Import contacts** (Guest List, and Contacts → Family & team) adds many people at once: paste rows copied from any Excel or Google Sheet into an Excel-like table (headers such as Name, Mobile, Family, City, Side are recognised; blank cells stay blank, so a number column with gaps never shifts onto the wrong names), upload an Excel or CSV file and match its columns (Name, Phone, second number, No. of guests, Family, City, Side, Notes: the sheet, heading row and columns are guessed, Hinglish headings included, with a live preview; the choice is remembered for the same headings), upload a contacts file (`.vcf` from Android, iPhone or Google Contacts), or on Android Chrome pick straight from the phone's contacts. Every row is shown with a check (ready, number looks wrong, already in your list, repeated, needs a name) before anything is added; people already listed without a number get the number filled in. For guests, a "No. of guests" / Pax / Members column is the whole family with its head (4 becomes the head +3); "Extra guests" or a "+3" cell counts only the others; "2+2", "4 persons" and "4-5" (read as 5) work too, and anything unreadable is flagged and kept in Notes. One Undo reverses the whole import, and plan limits are respected (counted in people). Code: `planner-app/bulk.js`.
11. **WhatsApp messages** (Setup & Data): invitation, RSVP reminder, stay & pickup details, thank-you, vendor payment note and task for someone, each editable, with placeholders like `{name}` and `{hotel}`.
   **Notifications** (🔔 in the sidebar and the phone top bar): when someone assigns a task to a person on the planner, that person gets a notification right away; once a day, people are reminded of their own task deadlines and of pending payments (7, 3 and 1 day before, on the day, then while overdue, weekly), and the owner also of everyone's overdue tasks. Each person picks for themselves which kinds they get (new task for me, my deadlines, others' overdue tasks, payments) and turns on phone notifications per device (web push; on iPhone after Add to Home Screen). Notifications show in the app and on the phone only: email is off for every planner and the app never mentions it; the admin can switch it on for one planner in /admin → Planners → that planner → "Also send notifications by email". "Which person are you in Family & team" links a member to the name tasks are assigned to; an email saved on a Family & team row works too. Only people on the planner (owner and Share) are notified; for anyone else, the **💬 WhatsApp** button on each task (and the "Assigned to …" toast) opens WhatsApp to that person with the task, deadline, days left, priority, function and notes filled in (the "Task for someone" template). Code: `planner-app/notify.js`, `lib/planner/notify.ts` (rules), `lib/planner/notifyServer.ts` (sending), collection `planner-notify` (per person and planner: settings, recent list, phones). The daily part runs from `/api/shaadi/cron/reminders`.
   **Quality of life** (`planner-app/qol.js`, checklist in `docs/planner/QOL_CHECKLIST.md`):
   - **📨 Send one by one** (Guest List) steps through invitations, RSVP reminders (skipping anyone reminded in the last 3 days), stay & pickup details or shagun thank-yous. WhatsApp opens with the message ready; coming back marks it sent and shows the next. Families sharing a number get one message.
   - **📅 Calendar** (🔔 → Settings): a private link (`/api/planner/cal/<token>.ics`, `lib/planner/calendar.ts`) for Google Calendar, iPhone or Outlook, with functions, run sheet items, task deadlines (only yours once you picked your name) and payments due. It can be reset or turned off.
   - **💬 Someone's task list**: one WhatsApp message with all of a person's open tasks and deadlines, from Tasks (pick a person) and the Family & team "Open tasks" column. The template is "Someone's task list".
   - **₹ Pay by UPI** (Payments): with a UPI ID on the vendor (or the payment), the button opens the phone's UPI app with the amount and a note, then asks "Mark as paid?". On a computer, it shows a QR code to scan.
   - **👤 My tasks**: a chip in Tasks and a "Your next tasks" card on the dashboard, using the Family & team name each person picks (stored with their 🔔 settings and returned as `meta.me`).
   - **Task details** (Tasks → Details): push the deadline by 1 day, 3 days or a week, or fix a date (the task's `due`, which wins over "days before the wedding" in both `core.js` and `lib/planner/notify.ts`; 📌 marks it); a checklist of steps (`steps`, shown as ☑ 2/4); and a thread of updates (`log`). A new update notifies the people the task is assigned to and whoever assigned it (`asgBy`), as the 🔔 type "Updates on tasks".
   - **Buttons on phone notifications**: "Mark done" and "Snooze 2 days" on task notifications, "Mark paid" on payment ones. The offline worker posts to `/api/planner/notify/act` with the saved sign-in (same rights as editing; view-only people get a "can't" note), and the change is saved like any edit.
   - **☑ Select** (every grid, `planner-app/pick.js`): tick rows (Shift-click for a range, the header box for all shown; on phones, tap ☑ Select then tap cards), then change a column for all of them, assign them, delete them, or use the page's own action: mark tasks done, mark invites sent, mark payments paid. One Undo reverses the whole change. Hidden in view-only mode.
   - **📅 What's due when** (Payments, `planner-app/money.js`): unpaid payments for the next 60 days by week with weekly totals and a small chart, overdue on top; tap one to jump to its row.
   - **By family** (Budget): paid, still to pay and total for each "Paid by" value, and the two families' totals with shared costs split half-half.
   - **📎 Receipts and contracts** (Payments and Vendors): photos (shrunk to JPEG on the device) and PDFs up to 10 MB, 12 per row. They go straight to the photo galleries' bucket under `r/<planner>/…` with a signed upload link (`/api/planner/planners/<id>/files`, `lib/planner/files.ts`); opening one hands out a 15-minute signed link to anyone with access to the planner. Owners and editors can add and remove them; removing deletes the file. Needs a signed-in planner.
   - **🙈 Hide pages from one person** (Sharing): for each family member, tick Budget, Vendors, Payments or Shagun to hide those pages from them. The server enforces it (`lib/planner/core.ts`: `hiddenFor`, `stripHidden`, `guardOps`): hidden collections are left out of what they load, of live changes and of their calendar and reminders, and their saves can't touch them. The owner always sees everything.
   - **👵 Parents mode** (bottom of the sidebar; per device): big text and tap-to-open cards, with only Tasks, Guests and Contacts. "Back to full planner" leaves it. `planner-app/family.js`.
   - **हिंदी** in Parents mode: the bar at the top has the same English / हिंदी switch as the sidebar (`planner-app/i18n.js`); Parents mode, Quick add and the speech recognition follow it.
   - **+ Add family** (Guest List, `planner-app/party.js`): only the head's name and phone, how many come with them (+1 to +4, or more) and the functions they are invited to. The family stays one row (`plus` on the guest; also editable in the "With them" column), and everyone in it is counted in guests, RSVPs, plates, beds, seats, arrivals and the plan's guest limit; WhatsApp invitations are counted per row. "✓ 5" answers for the whole party at every function they are invited to, "✕" declines for all, with Undo. People without a name count with the head's age group and diet.
   - **＋ Quick add** (round button, bottom right): add a guest ("Sharma uncle 98290 12345", or with "+4" at the end for four more people), a task (with who it's for) or a payment ("Caterer 50 thousand", with a due date) in one line, typed or spoken (🎤 uses the browser's speech recognition, Hindi or English). Undo removes it. Hidden in view-only mode.
   - **⏰ Now / Next** (Dashboard and Run Sheet, on days with a function; `planner-app/wedday.js`): a live card with the run sheet item on now and the next one ("in 25 min"), with call and WhatsApp buttons for the person responsible and ✓ Done (hidden in view-only mode). It refreshes every 30 seconds.
   - **💬 Vendors' timings** (Run Sheet, and "Send their timings" on a vendor's profile): a WhatsApp message for one vendor with only their items, grouped by function, with date, venue, time, place and the family's contact person and number for each.
   - **Run sheet alerts and morning summary** (🔔 → Settings, "Run sheet: starting soon" and "Morning summary"): about 15 minutes before a run sheet item, the person responsible gets a notification (high priority). Each morning of the last 30 days before the wedding (from 8 am India time), everyone gets one line, e.g. "12 days to go: 3 tasks today, ₹40,000 due Friday": the owner sees all tasks, others their own, and payments only show for people who get payment reminders. View-only people don't get the summary unless they switch it on. Both run every 5 minutes with the `/api/hostbook/cron` job, and each goes out once, because the inbox item's `ref` marks it sent. Rules: `runsheetSoon`, `runsheetItem` and `morningItem` in `lib/planner/notify.ts`.
   - **🪔 Starter plans by tradition** (`planner-app/traditions.js`): "Start a fresh plan" (new planner, or Setup & Data) asks which tradition: North Indian (the usual sample), Punjabi, Marwari, Gujarati, Bengali or South Indian. Each sets its own functions with start times, dress codes and catering meals, its ritual checklist, and its own tasks on top of the general timeline; sample tasks about functions it doesn't have (cocktail night, sangeet, milni, baraat route) are left out, and Milni is switched off where it isn't a custom. For a wedding of two traditions, **Functions → 🪔 Add a tradition** adds the other side's functions, rituals and tasks, skipping what's already there; one Undo removes them. Hidden in view-only mode. The plan keeps `settings.tradition`.
12. **Phone checks**: numbers are tidied as typed (`098290-12345` → `98290 12345`), wrong-looking ones are flagged, and possible duplicate guests are listed on the Guest List. **🔗 Merge duplicates** (`planner-app/pick.js`) merges each group into the guest entered first: empty fields are filled from the others, per-function answers keep the strongest (confirmed, declined, invited), and other names, numbers and notes go into Notes. One Undo reverses it.
13. **Search** (🔍 or Ctrl+K) finds any guest, vendor, task, payment or contact. **Undo** (↶ or Ctrl+Z) reverses the last changes.
14. **Wedding-day mode** shows the current function, what's next on the run sheet and one-tap calls; **Arrivals** ticks guests off as they arrive; **Share run sheet by link** gives a view-only page at `/planner/share/<code>` (run sheet and starred contacts only, no guests or money). The couple can turn the link off or replace it at any time.
15. **Guest and vendor details**: tap a guest's or vendor's name (or › next to it, or "All details" on phones) on any screen: Guest List, rooming and pickup lists, Shagun, Payments, Run Sheet, Contacts, Arrivals, search. A guest shows their number, RSVP, functions they're invited to, stay, pickup, family and shagun; a vendor shows quoted / negotiated / paid / left to pay, every payment, their run-sheet jobs and tasks, and the other quotes for the same job.
16. **Quick start tour**: a skippable tour the first time someone opens a planner on a device (remembered per email on that device). Replay it from Setup & Data or Account.
17. **Works offline and installs like an app**: once the planner has opened on a device, it opens there without internet and syncs changes when back online ("Install the app" in the sidebar, or Add to Home Screen).
18. **Photo Gallery** (sidebar, "Wedding apps"): every planner, on the free trial or a paid plan, includes a free `/photos` gallery. "Start my free gallery" makes it (or connects a gallery they already made on `/photos` with the same email). The full gallery dashboard opens inside the page (upload, albums, guest photos, share & QR, PIN, plan & payment), with the planner's own status card, Upgrade, Share & QR, Full screen and "View as a guest" buttons above it. The free days start with the **first photo**, not at sign-up. They can upgrade any time; payment runs in the dashboard's Plan tab.
19. **Wedding Invite** (sidebar, "Wedding apps"): the invite editor (`/shaadi`) opens inside the page. Designing and editing are free; publishing still needs an invite plan or the Shaadi Pack.
    **PDF Invites** (just below it): the same invite as a PDF. The Planner + Invite bundle and the Shaadi Pack include both the website and the PDFs, so a couple can send either one. See [PDF invites](#pdf-invites-pdf-invites).
20. **Who can edit photos and the invite**: the couple (the planner owner) always can. Under **Sharing**, each family member has two ticks, "📸 Can edit photos" and "💌 Can edit the invite". Unset, editors get both and viewers neither. Others see a read-only summary.
21. **When a gallery ends**: guests can't open it, and the photos are kept **14 days on Free, 31 days on a paid plan**, then deleted for good. The planner shows a red alert on the dashboard and the Photo Gallery page with the deletion date, and the couple gets an email when it goes offline and a last reminder 3 days before deletion. Upgrading or renewing in that time keeps everything.
22. **Shaadi Pack**: one payment unlocks the planner plan, publishes the invite and upgrades the photo gallery (the free one they already started, or a new one).
23. **Seating** (`planner-app/seating.js`): tables per function, "Seat everyone for me" (families together, people who declined left out), drag and drop on a computer, a printed table list, and a WhatsApp message with each guest's table. Guests with the guest app see their own table.
24. **Sangeet** (`planner-app/sangeet.js`): performances in stage order with songs and timings, a suggested order (nobody dances twice in a row where that can be avoided), rehearsals, "Put on Run Sheet", and an "On the night" screen for the anchor and DJ.
25. **Guest IDs** (`planner-app/guestids.js`, `lib/guestIds/`): families send the photo IDs hotels ask for from the guest app, and the couple downloads one PDF per hotel. Pictures are encrypted before they are stored, only the owner (and people ticked "🪪 Can see guest IDs" in Sharing) can open them, support and admins can't, and the daily job deletes them a few days after the wedding. It needs the photo storage bucket, and a guest app plan with *Stay*. Keep `PAYLOAD_SECRET` as it is: changing it makes stored IDs unreadable.
26. **Auto WhatsApp** (`planner-app/autowa.js`, `lib/waAuto/`): built, and shown as *Coming soon* until you switch it on. Setup steps: `docs/planner/AUTOMATIC_WHATSAPP.md`.
27. **Guest App** (`planner-app/guestapp.js`, `lib/guestApp/`, `public/guest-app/`): each family opens its own wedding app from WhatsApp (`/w/<invite link>/<family key>`), in Hindi or English: their functions, stay, camera, chat and games. It needs a published invite. Plans, prices, selling and an optional notice for guests are under **Wedding invites → Guest app plans & prices**; a couple moving up a plan pays the difference. After changing `public/guest-app/`, raise `ASSET_VERSION` in `lib/guestApp/page.ts` so phones fetch the new files.

The photo gallery and the invite each keep their own validity: they keep working when the planner's trial or plan ends, and the planner's pages for them keep working too.

When a trial or plan ends, the planner turns **read-only**: nothing is deleted, it can still be viewed and exported, and editing resumes the moment they upgrade or renew. "Explore the sample planner" works without an account and stays on that device.

### Running it from /admin (Wedding planner)
| I want to… | Do this |
|---|---|
| Change trial length (31 days now) or trial limits | **Planner plans → Free trial**: "Valid for (days)" and the Limits. |
| Change prices, limits, how many family members a plan allows | **Planner plans → (plan)**. Empty limit = unlimited. Applies at once to everyone on that plan. |
| Add a new plan / stop selling one | **Planner plans → Create new**, or untick "Show on the upgrade screen". Keep exactly one plan ticked as the free trial. |
| Change a customer's plan | **Customer planners → (customer)** → pick the plan → Save. Validity restarts from today unless you also type a "Valid until" date. |
| Give one customer more, less or no limit | **Customer planners → (customer) → Limits for this planner only**: collaborators, guests, vendor quotes, payments, tasks, functions, hotels, vehicles, shopping, shagun, run sheet, rituals, milni. Each shows what the plan gives and what they use; pick **Own number** or **No limit**, then Save. Stays through renewals and plan changes until set back to **Same as plan** (an extra is cleared when they pay for a plan that gives more). Lowering never deletes anything. Photos and video are on their **Photo gallery**, families on their **Guest app**, weddings and team on their **Planner Pro business** (linked from there). Code: `lib/ownLimits.ts`. |
| Extend or shorten validity | Same page → change **Valid until** → Save. |
| Give someone extra family seats | Raise **Collaborators** under "Limits for this planner only", or add people yourself under **Collaborators** on that customer's planner. |
| Let a family member edit (or stop editing) the photos or the invite | Same list: **Can edit the photo gallery** / **Can edit the wedding invite** (empty = editors yes, viewers no). Customers change this themselves under **Sharing**. A change takes effect within 6 hours for someone who already has the page open. |
| Change how long ended galleries are kept | **Photo gallery plans & prices**: "Free galleries: keep photos this many days after they go offline" (14) and "Paid galleries: …" (31). |
| Find a planner's photo gallery | **Customer planners → (customer) → Photo gallery**, or **Photo galleries** filtered by the planner id. |
| Pause a customer | Set **Status** to Suspended (read-only). |
| See a customer's planner (support) | **Customer planners → View** (opens it read-only for 2 hours). |
| See who changed what | **Planner activity**. |
| Add the Meta Pixel | **Planner landing page → Meta Pixel ID**. Sends PageView, Lead (code requested), StartTrial (planner created), Purchase (plan paid) and Contact (WhatsApp tap). Empty = off. |
| Change the WhatsApp button | **Planner landing page → WhatsApp number** (country code, digits only). Empty hides it. |
| Show testimonials | **Planner landing page → Testimonials**: replace a sample with a real customer's words and tick **Show on page**. The section is hidden while none are ticked. |
| See which ad brought a customer | **Customer planners → (customer) → Came from** (utm_source / campaign / content of their first visit). |

The starting plans (Free trial 31 days/30 guests/3 family members, Family ₹1,999, Grand ₹4,999) are created automatically the first time the planner is opened; edit them freely. The live site's trial allows 100 guests and 2 family members (changed in the admin). The owner is never counted in a plan's family members, so Family is 4 people in all. The Planner + Invite bundle (₹2,499) and the Shaadi Pack (₹4,499) are priced under **Planner landing page & promo codes**.

No new environment variables: the planner uses `PAYLOAD_SECRET`, `BREVO_API_KEY` (sign-in codes and invites), the Razorpay keys and the existing Razorpay webhook. Without `BREVO_API_KEY`, in development the sign-in code is filled in for you.

### For developers
- App source: `planner-app/` (plain JS + CSS, no build tools). After editing, run `npm run build-planner` to regenerate `public/planner/index.html` and the offline worker `public/planner/sw.js` (its version changes with every build, so phones pick up updates), and commit them.
- Offline: `planner-app/sw.js` caches the page, its files and fonts (never `/api`). The app keeps the last-opened planner in `localStorage` and opens it from there when the server can't be reached.
- Run sheet link: `shareToken` on the planner, `POST /api/planner/planners/:id/share`, page `app/planner/share/[token]/route.ts`. What it shows is decided in `runSheetView` (`lib/planner/core.ts`).
- Server: `lib/planner/core.ts` (merge, limits, tokens; pure and unit-tested), `lib/planner/server.ts` (Payload), routes in `app/api/planner/*`.
- Collections: `planners`, `planner-plans`, `planner-history`, `planner-logins` (hidden).
- Sync model: the app sends row-level changes (`{c, id, r}` / `{k, v}` / `{replace}`) with each save; the server applies them under an optimistic lock on `rev` and logs them, so other devices fetch just the changes since their last `rev` (polling every 7 s while visible). Plan limits and read-only states are enforced on the server.
- Photo Gallery and Wedding Invite pages: `planner-app/apps.js` (built after `invite.js`; see `scripts/build-planner.mjs`). The real `/p/<slug>/manage` and `/i/<slug>/edit` pages run in an iframe (`#appdock`, kept outside `#main` so re-renders don't reload it) with `#k=<pass>&em=1`. In embed mode those pages hide their own header, keep no key in `localStorage`, and talk to the planner with `postMessage` (`pt-photos-pass/key/changed/tab`, `pt-invite-pass/key/changed`).
- Passes: `lib/embedPass.ts`. A pass is 64 hex characters (expiry + HMAC of `kind:slug:expiry` with `PAYLOAD_SECRET`), valid 6 hours, accepted by the photos and invite APIs in `x-edit-token` like an edit key. The planner hands one out only to people with access to that section; the permanent invite key is shown to the owner only.
- Routes: `GET/POST /api/planner/planners/:id/photos` (summary; `{op:"open"}` makes or links the gallery and returns a pass), `GET/POST …/invite` (now with `canEdit` and `embed`), `PATCH …/collaborators` (`{email, photos, invite}`, owner only). Linking and the summary: `lib/plannerPhotos.ts`; access rules: `sectionAccess`/`canEditSection` in `lib/planner/core.ts`.
- Tests: `tests/planner.test.ts`, `tests/planner-apps.test.ts` (`npm test`).

---

## Planner Pro (`/planner-pro`)

For wedding planners: all their weddings in one login. They start at `/planner/signup?pro=1` (21-day trial, 2 weddings), then see every wedding with days to go, replies, and what is late or due this week. Each one opens as an ordinary planner with no limits.

- **Plans and prices**: **Wedding planner → Planner Pro plans** (Solo ₹9,999, Studio ₹19,999, Agency ₹39,999 a year to start with), by open weddings and team size. **Planner Pro businesses** lists the accounts; their weddings are ordinary *Customer planners* with *Planner Pro business* filled in.
- **What couples see**: the business's logo, name and phone in the menu instead of ours, and on shared run sheets. Invites come "from" the business. They never see other weddings.
- **Done** frees a place and makes the wedding read-only. **Hand over** makes the couple the owner for good (editing stays open until the business's end date).
- **Team members** can open, edit and add weddings; only the owner changes the team, business details and plan.
- When a plan ends, every wedding becomes read-only until it is renewed. Nothing is deleted.
- Guests sending a photo ID for one of these weddings are told that the wedding planner sees it too.
- Code: `lib/planner/proCore.ts` (rules), `lib/planner/pro.ts`, `/api/planner/pro`, `planner-app/pro.js`.

## Invites for other functions (`/function-invites`)

The invite maker also does roka, engagement, godh bharai, naamkaran, griha pravesh, birthday, anniversary and puja invites, at the same plans and prices. `/shaadi/create?occasion=engagement` opens one with its own sample and wording. The words for each function are in `lib/shaadi/occasions.json` (run `npm run build-studio` after changing it). These invites can't be connected to a wedding planner, which would overwrite their names and date.

## PDF invites (`/pdf-invites`)

Illustrated PDF invitation cards, one per function and a family cover page. Every theme has cards for the engagement, Mehendi, Haldi, Sangeet, prayers, the ceremony, the reception and any other event; the event's name picks its card (`cardFor`), and the couple can swap it. Each card has tappable **Directions**, **Add to calendar** and **Tap to RSVP** buttons.

- **For couples**: design at `/pdf-invites/create`, or open **PDF Invites** in the wedding planner, where names, functions, venues and families are already filled in. **Events** offers functions to add with one tap. **Look** picks the theme (seven for every wedding, and two or three each for Sikh, Muslim, Hindu, Christian, Jain and Buddhist weddings), switches between the card alone and the card on a linen table, and adds or removes the dogs on Classic Garden's Reception card. **Send** shares the PDF (phones share the file straight to WhatsApp), sends a WhatsApp link, downloads one or all, and marks families as sent (with a connected planner, in its Guest List's **Sent?** column too).
- **Faith themes** come with a symbol, an opening line, a verse and an invitation line (`lib/pdfInvite/faiths.ts`). The couple can change or switch off each one in **Cover**. Changing theme replaces only the words the couple has not edited. While the example wedding is untouched, it changes to an example of that faith.
- **It is the same invite as `/shaadi`**: one record, one plan, one guest list. Designing is free; PDFs open once the invite plan is live. Basic has one PDF for everyone; Premium and Royal have a PDF per family with only the functions they are invited to. A family with nothing ticked in the planner gets every event, and the Send tab says so; a family with no event in the PDF gets no PDF, also in **Download all**.
- **Free preview link**: before paying, the editor (here and on `/shaadi`) makes a link such as `/pdf/<link>?preview=<code>` or `/i/<link>?preview=<code>`. It shows the latest draft with every event under a "Pandora Templates, preview only" watermark (`lib/previewMark.ts`, and `mark()` in `render.ts`); replies are not saved. The code comes from the private edit key, so an unpaid invite cannot be guessed. After payment the same link opens the real invite.
- **RSVPs** from a PDF go to the invite's replies and, with a connected planner, into that family's rows on the Guest List (or "RSVPs to review" when sent from the general PDF by someone we can't match).
- **WhatsApp messages in the planner** can use `{pdf}` for the family's PDF link.
- **After a change**, press **Save for guests**. PDF links, the RSVP page and calendar buttons use the new details at once. A PDF file already saved on a phone keeps its old printed text.

| What | Where |
|---|---|
| Layout of the cards (positions, colours, wording, which card an event gets) | `lib/pdfInvite/design.ts`, used by both the preview and the PDF |
| Themes (name, colours, where the text goes) | `THEMES` in `lib/pdfInvite/design.ts`; artwork in `public/pdf-invites/{art,thumb}/<theme>/` (Classic Garden's is directly in those folders). On a linen table, each theme's card is laid on Classic Garden's photos in `scene/` |
| Each faith's wording, suggested functions and example; the symbols | `lib/pdfInvite/faiths.ts`; `lib/pdfInvite/marks.ts` |
| Adding a theme | Add it to `THEME_IDS` and `THEMES`, save 1440 × 2160 pictures as `<theme>-cover.png` and one for each of `CARD_IDS` (faith themes use the ceremony's for prayers), then `node scripts/make-pdf-invite-themes.mjs <folder> <theme>`. For the landing page, save samples in `public/pdf-invites/lp/themes/` as `<theme>-cover.webp` and `-mehendi.webp` (`-ceremony.webp` for a faith theme) |
| Drawing the PDF | `lib/pdfInvite/render.ts` |
| Links and calendar | `lib/pdfInvite/links.ts`, `app/api/pdf-invites/calendar` |
| Guests' addresses | `/pdf/<link>/<family>` (the file), `/rsvp/<link>/<family>` (the reply page) |
| The maker and reply page | `components/pdfInvite/`, `app/(pdfinvite)/` |
| Artwork (JPG for the PDF, WebP for the screen) and lettering (open licences, in the same folder) | `public/pdf-invites/` |
| The planner's page | `planner-app/pdfinvite.js`, then `npm run build-planner` |

## Developer guide

### Run locally
```bash
npm install
cp .env.example .env.local     # set PAYLOAD_SECRET and DATABASE_URI (MongoDB)
npm run seed                   # load the starting content (once per new database)
npm run dev                    # http://localhost:3000 (admin at /admin)
```

### Where things live
| What | Where |
|---|---|
| Follow-ups (our own CRM in the admin; `lib/crm/` is LeadFlow, a product) | `lib/followups/core.ts` (rules per product, messages), `lib/followups/server.ts` (reading and saving), `components/admin/FollowUps.tsx`. A new product needs a loader and an item function there |
| Admin config (collections, fields, globals) | `payload.config.ts`, `collections/*`, `globals/*`, `blocks/*` |
| Product sales page | `components/landing/ProductLanding.tsx` + `components/sections/*` |
| Page-builder block renderers | `components/blocks/RenderBlocks.tsx` |
| Routes | `app/(frontend)/` (site), `app/(payload)/` (admin), `app/api/*` (checkout, contact, downloads, live data) |
| Pricing, offers and promo codes (server-side only) | `lib/pricing.ts` |
| Payment gateway abstraction | `lib/payments.ts` |
| Emails | `lib/email.ts` |
| Starting content | `scripts/seed.ts` |
| Link map: landing pages outside the admin, old addresses that redirect, robots.txt rules | `lib/siteLinks.ts` (used by `next.config.ts`, the footer, the homepage block, the sitemap and robots.txt) |
| The shared look of every landing page (cream and plum, DM Serif headings, Poppins text; each app keeps one accent colour) | `public/brand/pandora.css` (fonts and `--pt-*` colours); `lib/brand.ts` adds it to the Shaadi and Photos pages, the CRM pages link it, and `scripts/build-workout.mjs` inlines it for `/workout`. The apps themselves, after sign-in, keep their own look. |
| Invite themes that are whole pages of their own ("bespoke"): **Chhatri** (a client's card: envelope, Ganesha, pull-down scroll, event cards, chhatri with RSVP), **Jalrang** (watercolour: the guest taps a pencil sketch and it is painted in; a calendar page with the date circled; a painted card and flower per event, coloured by its dress code), **Roshni** (evening: light a diya, string lights, the real moon phase on the wedding night, a glowing lantern per event, the reply floats up as a sky lantern), **Safar** (a train ticket in the guest's name that they punch to board; a split-flap departure board; a station per event with a train that follows the scroll; a reservation slip that gets stamped), and four **arcade** themes: **Khel** (walk and jump to the wedding), **Baraat** (drive the decorated car there, seen from above), **Udaan** (a parrot flies the love letter over the rooftops) and **Haveli** (drop floors to build the family house). In each, one invite gives an invitation page, a 9:16 reel guests can watch and the couple can save as an MP4, and a one-tap game that tells every event and reveals the date piece by piece; links ending in `#play`, `#reel` or `#card` open at one of them. They share `lib/shaadi/themes/arcade/`: `page.html`, `art.js` (the pixel art, drawn by code) and `engine.js`, with one `game-<name>.js` per theme (its colours, clothes, tune, words, game and last picture); the build puts them together, and the reel is the game playing itself. To add another, write a `game-<name>.js` and list it as below. The video is made on the visitor's phone, so nothing is rendered on the server | `lib/shaadi/themes/<name>.html` (edit it, then `npm run build-studio`), images (Chhatri only; the others are drawn in the page) in `public/invite-themes/<name>/`, list in `lib/shaadi/themes/index.ts`, and in the editor's theme list plus `BSP`/`BSPI` in `lib/shaadi/studio.html` (BSPI holds each theme's form box text). All but Chhatri read English and Hindi (other languages show English) and follow the editor's section switches for Our journey and Photos. The couple picks the theme and fills it in from the usual invite maker (closing line, helpline contacts and monogram appear when it is chosen); the editor shows it live in an iframe (`/shaadi/theme/<name>`). Live guest links (`/i/<link>`) serve the theme page itself, and its RSVPs post to the same `/api/shaadi/rsvp/<link>` as every invite, so they reach a connected wedding planner. A new theme must keep the planner rules that `tests/invite-themes.test.ts` checks for every bespoke theme: draw events only from the invite state it is given (the server has already cut it to the guest's functions), post replies with the guest's link (`INV.gs`) and the function names shown (none when declining), only on a live invite, and show no reply form to a guest invited to none of the functions. Akshita & Pranshu's invite in this theme is made once on deploy by `lib/content/chhatriInviteRelease.ts` (a draft: /admin → Wedding invites). |
| Search-engine data (breadcrumbs, organisation, website) | `lib/structuredData.ts`, `lib/cms/seo.ts`, `lib/cms/pageText.ts` |

### Upgrading an existing database
The animated sheet preview moved from code into the admin. Run `npm run fill-preview` once against an existing database (production `DATABASE_URI` in `.env.local`) to give the Wedding Planner its preview back; it changes nothing if the product already has one. Don't re-run `npm run seed` on a live database: it overwrites the starting content.

To link the homepage and menu to every product (the "Our products" section, Online Planner / Invites / Stays in the menu, and old `/wedding_planner` links fixed), run `npm run upgrade-home` against the live database. It only prints what it would change; run `npm run upgrade-home:apply` to save. It leaves anything you have already changed alone, and running it again changes nothing.

Content packs in `lib/content/` publish themselves once (so far: the homepage, Workout Challenge page and first ten blog posts; the four categories; fifteen category blog posts and covers; landing-page fixes; the December 2026 plans and prices; Workout free months; and the apps-first homepage hero), the first time the production site starts after deploying (`lib/content/autoPublish.ts`; a marker in the `content_releases` collection stops it running twice, so later admin edits are never overwritten). Pull request previews never run it, and local development skips it unless you set `AUTO_PUBLISH_CONTENT=1` (`0` switches it off everywhere). `npm run publish-content` shows what it would change, and `npm run publish-content:apply` publishes it by hand, e.g. to another database.

### Addresses
- Landing pages outside the admin: `/planner` (online planner), `/planner-pro`, `/function-invites`, `/shaadi` (invite maker), `/pdf-invites` (PDF invite maker), `/photos`, `/workout`, `/hostbook`, `/stays`, `/crm-software` (LeadFlow CRM) and `/real-estate-crm` (LeadFlow for Real Estate). Free tools and bundles with their own pages: `/wedding-budget-calculator`, `/airbnb-profit-calculator` and `/shaadi-pack`. `/CRM` and `/crm` open the CRM app itself; Next.js rewrites ignore letter case, so the sales pages need their own addresses.
- LeadFlow plans are self-serve: a company admin opens **Menu → Plan & billing** in the CRM (or arrives there from "Choose Starter/Growth" on the sales pages), picks Starter (₹499/month, 3 users) or Growth (₹999/month, 10 users) for 1, 3, 6 or 12 months and pays with Razorpay. The plan switches on at once, the Razorpay webhook confirms it even if the tab was closed, paying again extends from the current end date, and the admin gets a receipt email. Prices live in `lib/crm/billing.ts`. The platform admin screen (`/CRM/admin.html`) can still change a plan by hand.
- LeadFlow reads Meta lead form leads from a Google Sheet by itself: a company admin opens **Menu → Meta leads & Google Sheet**, shares the sheet with the server's Google service account and pastes its link; new rows become leads every few minutes. Server setup (one Google key, one cron job): `docs/crm/META_TO_SHEET_TO_CRM.md`.
- LeadFlow is sold as two products on one app: sign-ups from `/real-estate-crm` go to `/CRM/signup.html?for=real-estate` and start with real estate mode on; everyone else starts as a normal CRM. Either can switch the mode in the menu.
- Old addresses redirect permanently: `/wedding_planner` and `/wedding_planner_sheet` → `/wedding-planner-spreadsheet`, `/workout_challenge` and `/workout_challange` → `/workout-challenge-tracker`, `/crm-software.html` → `/crm-software`, `/real-estate-crm.html` → `/real-estate-crm`. On Hostinger the two `.html` addresses show the page itself instead (the files in `public/` are served before the app sees the request), so old links still work. Add more in `LEGACY_REDIRECTS` in `lib/siteLinks.ts`, but never for an address that is a live page. The two spreadsheet products keep their admin slugs (`wedding_planner_sheet`, `workout_challange`, so orders, codes and `?ref=` links are untouched) and are shown at the readable addresses listed in `PRODUCT_PATHS`; leave those slugs as they are in the admin.
- Links to `/planner`, `/shaadi` and the CRM must be plain `<a>` tags (or `components/ui/SmartLink`), not Next's `<Link>`: they are not Next.js pages, and a prefetch of them never finishes.

### Changing the data model
Edit `collections/*` and run `npm run generate` to update types and the admin import map. MongoDB needs no migrations: new fields simply appear.

Use a separate Atlas database (or cluster) for local development, so testing never touches real orders.

### Categories
The site is organised into four categories, each with its own page and accent colour on the shared plum/cream base: **Weddings & Events** (`/weddings`), **Self-Improvement** (`/self-improvement`), **Business Software** (`/business`) and **Hosts & Hospitality** (`/hospitality`).
- They are defined, with every app, in `lib/siteLinks.ts` (`CATEGORIES`, `LANDING_PAGES`). The Products menu, the footer, the homepage "Our products" tiles, the category pages and "You might also like" on product pages are all built from there plus the published shop products, so a new product appears everywhere by itself.
- Free calculators (no sign-in, each leads to an app) are listed in `FREE_TOOLS` in `lib/siteLinks.ts`, with their sums in `lib/tools/` and their screens in `components/tools/`. Weddings has seven: budget (`/wedding-budget-calculator`), cost splitter between the families (`/wedding-cost-splitter`), shagun (`/shagun-calculator`), checklist & countdown (`/wedding-checklist`), catering (`/wedding-catering-calculator`), bar (`/wedding-bar-calculator`) and savings (`/wedding-savings-calculator`).
- **`/wedding-tools`** gathers every wedding app and free calculator on one page, with a step-by-step guide (`lib/tools/weddingHub.ts`; `tests/wedding-tools.test.ts` fails if a new wedding tool or app is left off it). A category with a `hub` shows one link to it in the Products menu instead of every tool. A new free tool also needs its address added to `SITEMAP_LANDING_PAGES`.
- A shop product's category: **Shop → Products → (product) → Category**. Left empty, it is worked out from the address and name.
- One-time content updates (the homepage and menu wording) live in `lib/content/` and are listed in `RELEASES` in `lib/content/autoPublish.ts`. Each runs once on Hostinger after deploy, and only replaces text that still has its old default wording. The December 2026 ones: `2026-12-landing-fixes` (Workout tracker card image, workout plan lines), `2026-12-plans-prices` (planner trial 31 days with 3 family members, Family ₹1,999, bundle ₹2,499, Shaadi pack ₹4,499, LeadFlow ₹499 / ₹999), `2026-12-workout-free-months` (Workout pledges and money back removed; showing up all year earns free months), `2026-12-home` (app screens in the hero, apps-first buttons, "Pick where to start") and `2026-12-family-wording` with `2026-12-family-wording-grand` (planner plans say "You + 3 family members" instead of "Invite 3 family members to plan with you", and the same for the trial and Grand).

### Ad links (headline versions)
Add `?v=<version>` to an ad's link and the page's headline matches the ad. No `v`, or one not in this table, shows the main headline. The version is sent to Meta with every Pixel event as `ad_variant`, and remembered for the visit, so sign-ups and purchases are credited to the headline that brought the visitor. Combine with UTM tags as usual, e.g. `/shaadi?v=rsvp&utm_source=meta&utm_campaign=invites`.

| Page | Versions | Where the wording lives |
|---|---|---|
| `/planner` | `family`, `budget`, `guests`, `invite` | `planner-app/landing.js` (`LP_HERO`), then `npm run build-planner` |
| `/shaadi` | `rsvp`, `save`, `cost`, `family` | `lib/adVariants.ts` |
| `/photos` | `guests`, `qr`, `albums` | `lib/adVariants.ts` |
| `/hostbook` | `register`, `website`, `profit`, `sync`, `book` | `lib/adVariants.ts` |
| `/workout` | `home`, `family`, `streak`, `beginner`, `shaadi`, `festive` | `workout-app/landing.js` (`LP_HERO`), then `npm run build-workout` |
| `/crm-software` | `followup`, `team`, `ads`, `price` | `public/crm-software.html` |
| `/real-estate-crm` | `inventory`, `visits`, `partners`, `pages` | `public/real-estate-crm.html` |

When adding a version outside `lib/adVariants.ts`, also add it to that page's `data-variants` list on the `pt-track.js` script tag (the test in `tests/ad-variants.test.ts` checks they match).

### Ads tracking (Meta Pixel)
One Pixel for the whole site: **Settings → Site settings → Tracking**. The shop pages load it through `components/Pixel.tsx`; every app page (planner, invites, photos, workout, HostBook, Stays, CRM) loads `public/pt-track.js`, which reads the same ID from `/api/site/pixel`.

Every event says which product it came from (`content_ids`, `content_name`, `content_category`; the list is in `lib/tracking.ts`), so in Events Manager you make one custom conversion per product (e.g. *Purchase where content_ids contains planner*) and each campaign optimises for its own product.

| Event | When |
|---|---|
| PageView, ViewContent | a landing page opens (shop product pages: ViewContent with the price) |
| Lead | the planner sends a sign-in code |
| CompleteRegistration | an account is created (planner, workout, photos, HostBook, CRM) |
| StartTrial | a planner trial starts |
| Contact | a WhatsApp link is tapped on an app page |
| InitiateCheckout | the checkout page opens, or a Razorpay window opens in an app |
| Purchase | a paid order (with its value; the order id is the event id) |

Server events (Conversions API) are already reaching the same Pixel and are matched to the browser events; nothing in this code sends them, so check Events Manager → Settings if they ever stop.

### Hosting (Hostinger)
The live site runs as a **Node.js app on Hostinger** (hPanel → Websites → pandoratemplates.com). Hostinger builds and deploys every merge to `main` by itself (Git auto-deploy, `npm run build`, Node 22); there is nothing to upload by hand. Its CDN (hcdn) sits in front of the site. (`vercel.json` turns off Vercel's Git deploys; the site is not on Vercel.)

- **Checks:** GitHub Actions runs **CI** (`.github/workflows/ci.yml`: type check, lint, tests, built apps match their sources, seed and production build against a throwaway MongoDB) on every pull request and every push to `main`. **Live site check** (`.github/workflows/live-check.yml`) opens every page of the live site in a real browser every 3 hours with `scripts/check-live.cjs` and fails, which emails the repo owner, if a page shows an error or one of its script files is missing. Run it yourself with `node scripts/check-live.cjs https://pandoratemplates.com` (needs Playwright).
- **Pull request previews:** Hostinger builds every pull request on its own temporary `*.hostingersite.com` address with the live site's environment variables. The build notices it is a preview (a Hostinger build of a branch other than `main`, see `lib/previewTarget.mjs`) and then uses its own database instead of the live one: the live `DATABASE_URI` with `-preview` added to the database name (or `PREVIEW_DATABASE_URI` if set), filled with `npm run seed` before each preview build. Previews also get demo payments and no email, storage, CRM or WhatsApp keys, and never publish content packs. The live site (`main`) is never changed by this.
- **Environment variables:** hPanel → Websites → pandoratemplates.com → **Node.js → Environment variables**. Changing one restarts the app; a `NEXT_PUBLIC_…` value is built into the pages, so start a new build afterwards (Deployments → Rebuild, or merge any change).
- **Needed there:** `DATABASE_URI`, `PAYLOAD_SECRET`, `NEXT_PUBLIC_SITE_URL` (`https://pandoratemplates.com`; `www.` is allowed automatically, and a trailing `/` does no harm), `CLOUDINARY_URL`, `BREVO_API_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, **`RAZORPAY_WEBHOOK_SECRET`** (see Payments below), `CRON_SECRET`, the `PHOTOS_…` storage keys, `CRM_SUPERADMINS` (LeadFlow platform admin), `GOOGLE_SERVICE_ACCOUNT_JSON` (LeadFlow reads Meta lead sheets), optionally `HOSTBOOK_MAIL_SECRET` (HostBook booking emails; `CRON_SECRET` is used without it), and `AUTO_PUBLISH_CONTENT=1` (publishes a new content pack by itself on the first start after a deploy).
- **MongoDB Atlas → Network Access:** allow `0.0.0.0/0`, or Hostinger's outgoing IP for the site (shared hosting IPs can change, so `0.0.0.0/0` with a strong password is the reliable choice). Add a database name to the connection string (e.g. `/pandora?`).
- **Cloudinary:** images and videos load from Cloudinary's CDN; paid product files are stored as *private* and only reachable through the paid-order download link. Uploads go straight from the browser to Cloudinary, so big files never pass through the site's own request-size limit (Cloudinary's free plan allows up to 10 MB per image/file and 100 MB per video).
- **Scheduled jobs:** hPanel → Advanced → **Cron jobs** call these addresses with `Authorization: Bearer <CRON_SECRET>`:

  | Address | How often | What it does |
  |---|---|---|
  | `/api/hostbook/cron` | every 5 minutes | Airbnb / Booking.com calendar sync and HostBook's daily jobs (`docs/hostbook/README.md`); also the wedding planner's run sheet alerts and morning summary (`runPlannerSoon` in `lib/planner/notifyServer.ts`) |
  | `/api/crm?r=sheet_cron` | every 5 minutes | LeadFlow reads each company's Meta leads sheet (`docs/crm/META_TO_SHEET_TO_CRM.md`) |
  | `/api/workout/cron/reminders` | every hour | workout reminder pushes and the 9 pm "streak at risk" alert |
  | `/api/shaadi/cron/reminders` | once a day | invite reminder emails, planner ↔ invite cross-sell, today's batch of past-buyer offers, and the wedding planner's daily task and payment reminders |
  | `/api/photos/cron` | once a day | gallery expiry emails, hiding and deleting ended galleries (`docs/photos/README.md`) |
- **Service workers:** Hostinger does not send the `Service-Worker-Allowed` header, so the planner, workout and HostBook apps register their offline workers from the site root (`/planner-sw.js`, `/workout-sw.js`, `/hostbook-sw.js`).
- **First run on an empty database:** `npm run seed` once against it (with its `DATABASE_URI` in `.env.local`), then create the first admin login at `/admin`.
- **New domain:** update `NEXT_PUBLIC_SITE_URL` and rebuild, or admin logins on the new domain are refused.

### Payments (Razorpay)
Checkout uses **Razorpay** whenever `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are set; without them it runs in demo mode.
1. **Test mode:** use the `rzp_test_…` keys. Checkout shows a "TEST MODE" banner. Pay with UPI ID `success@razorpay` (or `failure@razorpay` to test a failed payment), or an Indian test card such as Visa `4100 2800 0000 1007` / RuPay `6527 6589 0000 1005` (any future expiry, any CVV, any 4–10 digit OTP). Cards like `4111 1111 1111 1111` count as international and are rejected unless international payments are enabled on the Razorpay account.
2. **Webhook (required before launch):** Razorpay Dashboard → Webhooks → Add webhook: URL `https://<your-site>/api/payment/webhook`, events `payment.captured` and `order.paid`, and a secret you choose. Set the same secret as `RAZORPAY_WEBHOOK_SECRET`. This confirms orders and emails the files even if a buyer closes the tab right after paying.
3. **Go live:** complete Razorpay's account activation (KYC), generate **live** keys, replace both keys in Hostinger's environment variables, add the webhook again in **Live mode** (test and live webhooks are separate), and rebuild. The banner disappears automatically with `rzp_live_` keys.

Prices are always calculated on the server, and every payment is confirmed with Razorpay's signature before the order is marked paid. Confirmation is idempotent: the checkout page and the webhook can both confirm the same order without double-emailing or double-counting commission.

### Security notes
- Prices, promo discounts and commissions are always calculated on the server.
- Paid files are private. `/api/download/<orderId>` checks the order is paid, then issues a signed link valid for 10 minutes.
- Orders, affiliates and contact messages can't be read or created through the public API.
- The offer countdown and purchase popups only ever show real data: the bonus timer counts to when that visitor's bonus window genuinely closes (enforced by a signed, server-checked cookie; late orders don't get the bonus), and popups show real paid orders from the last 30 days (first name and city only). India's 2023 dark-patterns guidelines prohibit "false urgency" and fake social proof.
