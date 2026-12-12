# Wedding photo galleries (/photos)

Couples make a gallery, add their wedding photos and videos, and share one link (`/p/<link>`) or a QR code with guests.

| Page | What it is |
|---|---|
| `/photos` | Landing page, plans, "Create my gallery", sign in with email code |
| `/photos/demo` | A sample guest gallery with sample photos (no database), linked from the landing page |
| `/p/<link>` | The gallery guests see: cover, album tabs with a cover photo each, lightbox, slideshow, download one photo or a whole album as ZIP, "Add your photos" (plans with guest uploads: Premium and Royal by default) |
| `/p/<link>/manage` | The couple's dashboard: upload, albums, drag photos into order (⇅ Arrange), album covers, select all, ZIP of selected photos, preview with quick approve/hide/cover/delete, share/QR, PIN, plan & payment |
| `/api/photos/…` | Every API call (one file: `app/api/photos/[...path]/route.ts`) |

Admin: **Wedding photos** group → *Photo galleries*, *Photos & videos*, *Photo gallery plans & prices*.
Coupon codes: add a product deal of type *Wedding photo gallery plan* (or leave the plan empty for every plan and renewals).

## How the files move (and why it's cheap)

- The browser shrinks each photo before uploading: a display copy (long edge 2560 px) and a thumbnail (640 px). Royal also keeps the full-size original. Nothing heavy goes through the website server.
- Files go **straight from the browser to the storage bucket** with signed links that are valid for one hour and only accept the exact file size we approved.
- Guests load photos **straight from the bucket's public address**. File names contain a random part, so nobody can guess them.
- Videos (Premium/Royal) are stored in the same bucket and play in the browser's own player. Optional: Bunny Stream (see below).

## Plans (defaults, editable in admin)

| Plan | Price | Photos | Video | Online for | Guest uploads | Originals | Face sorting |
|---|---|---|---|---|---|---|---|
| Free | ₹0 | 300 | none | 30 days from the first photo | no | no | no |
| Basic | ₹1,299 | 3,000 | none | 1 year | no | no | no |
| Premium | ₹2,999 | 8,000 | 5 GB | 2 years | yes | no | yes |
| Royal | ₹5,999 | 20,000 | 25 GB | 5 years | yes | yes | yes |

Renewal: ₹399 per extra year, except Royal at ₹999 (each plan has its own optional renewal price; empty = the general one). Upgrades pay the difference. Paying never shortens how long a gallery stays online.

**Live on 4 Dec 2026** (changed in the admin, so they differ from the defaults above): Free ₹0, 300 photos, 30 days, guest uploads on; Basic ₹1,299, online 6 months; Premium ₹2,999, online 1 year; Royal ₹4,999, online 1 year. Renewal ₹499; Royal renewal ₹999 (from 12 Dec 2026, because full-size originals make a Royal year cost far more to store than ₹499). Photos are kept 14 days (Free) or 31 days (paid) after a gallery ends.

A Free gallery's days start when the couple adds their first photo (`freeStartedAt`), not when it is made. After any gallery ends, its photos are kept 14 days (Free) or 31 days (paid), then deleted; both numbers are in **Photo gallery plans & prices**. Every online wedding planner includes a free gallery on its Photo Gallery page (`lib/plannerPhotos.ts`; the gallery's `planner` field links it).

## Set up storage: Cloudflare R2 (recommended)

R2 has a free tier (10 GB stored, 1M uploads and 10M reads a month) and **never charges for downloads**, which matters because guests view photos many times.

1. Cloudflare dashboard → **R2** → *Create bucket*, e.g. `pandora-photos` (location: Asia-Pacific). Cloudflare asks for a card to turn R2 on, even on the free tier.
2. Bucket → **Settings → Public access → Custom domain** → add `photos.pandoratemplates.com` (Cloudflare creates the DNS record if the domain is on Cloudflare; otherwise use the bucket's `r2.dev` address for now).
3. Bucket → **Settings → CORS policy** → paste:
   ```json
   [
     {
       "AllowedOrigins": ["https://pandoratemplates.com", "https://www.pandoratemplates.com", "http://localhost:3000"],
       "AllowedMethods": ["PUT", "GET", "HEAD"],
       "AllowedHeaders": ["content-type"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
4. R2 → **Manage API tokens** → *Create API token* → permission **Object Read & Write**, only this bucket. Copy the Access Key ID, Secret and the S3 endpoint.
5. Add to the site's environment variables (Hostinger → your Node app → Environment variables), then redeploy:
   ```
   PHOTOS_S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
   PHOTOS_S3_REGION=auto
   PHOTOS_S3_BUCKET=pandora-photos
   PHOTOS_S3_KEY_ID=...
   PHOTOS_S3_SECRET=...
   PHOTOS_PUBLIC_URL=https://photos.pandoratemplates.com
   ```

Other S3-compatible storage works with the same variables (only the endpoint/region change): Backblaze B2 (about half R2's storage price, free downloads up to 3× what you store), Hetzner Object Storage, Wasabi, AWS S3.

Without these variables the site stores files in `./.photos-local` (local development only; refused in production).

## Daily job (needed)

Once a day, call:
```
GET https://pandoratemplates.com/api/photos/cron
Authorization: Bearer <CRON_SECRET>
```
It emails couples before their gallery expires, hides expired galleries, emails again when a gallery goes offline (with the deletion date) and 3 days before deletion, deletes files of galleries that stayed expired (14 days for Free, 31 days for paid), and clears uploads that never finished. Use the same `CRON_SECRET` as the other jobs; on the live site it is a Hostinger cron job (hPanel → Advanced → Cron jobs, see "Hosting" in the main README). Without the secret the address answers 401.

## Optional: Bunny Stream for smoother video

Off by default and costs nothing while off. Videos then play straight from R2 (fine for highlight films; very large 4K files may buffer on slow phones).

To turn it on: bunny.net → Stream → create a Video Library → API → copy the Library ID and API key, then set
```
BUNNY_STREAM_LIBRARY_ID=...
BUNNY_STREAM_API_KEY=...
```
New Premium/Royal videos are then also sent to Bunny (Bunny fetches them from R2), and guests get Bunny's adaptive player once encoding finishes. Bunny bills for storage and streaming, with a $1 monthly minimum once the account is active.

## Photo order, album covers, ZIPs and emails

- **Order:** every photo has a `position` (smallest first), which starts as the time it was taken. In an album, *⇅ Arrange* lets the couple drag photos (or use ‹ ›) and *Save order*; *By date taken* puts the album back. Photos added before this existed get their position the first time the gallery is opened.
- **Album covers:** *Album cover* (on a selected photo, or in the preview) picks the photo guests see on that album's tab; without one, the album's first photo is used. Stored as `cover` in the gallery's `albums`.
- **ZIP downloads** are built in the visitor's browser straight from storage (no server work, no download cost on R2): guests get *Download album* when downloads are on, couples get *Download* for selected photos. Big albums come in parts of about 400 MB. Videos are left out (they're saved one by one from the viewer). This needs `GET` in the bucket's CORS policy (above).
- **"Your guests sent N new photos" email:** sent to the couple when guests upload, at most once every 6 hours (`guestMailAt` on the gallery). Its button opens the dashboard on *To approve*.
- **Sample gallery tracking:** clicks on links to `/photos/demo` send the Meta custom event `SampleGalleryClick` (with `placement`), the page itself sends `SampleGalleryView`, and its button `SampleGalleryCta`. A couple who saw it before signing up gets *Saw the sample gallery before signing up* ticked on their gallery (admin → Photo galleries → filter by it), and their `CompleteRegistration` event carries `saw_sample: yes`.
- **QR codes** use `public/vendor/qrcode-generator-1.4.4.min.js` (MIT), served from this site; the invite maker uses the same file.

## Face sorting (People, "Find my photos")

Premium and Royal (tick **Face sorting** per plan in *Photo gallery plans & prices*). The couple turns it on in their dashboard's **People** tab (with a consent tick, saved as `faceSettings.consentAt`) and chooses which parts to use:

- **Scan new photos**: the browser fetches each photo not scanned yet from storage, finds the faces and saves them. Works for the couple, or for the admin from **/admin → Photo galleries → Open couple's dashboard** (`/api/photos/admin-open/<id>`, admins only). It can be stopped and continued.
- **Scan photos as I upload them**: the couple's uploads are scanned while they upload.
- **Guests' phones scan the photos they send**: guest uploads are scanned on the guest's phone (needs "Guests may add photos"). The phone sends the faces with the same ticket as its upload, so it can only add faces to its own photos.
- **Find my photos**: guests take a selfie in the gallery; their phone turns it into a face code and the gallery shows the photos of the matching person. The selfie never leaves the phone and the code isn't stored.
- **Arrange by person** (in an album) and **Download their photos** (for a person).

How it works: faces are found in the browser with [face-api](https://github.com/vladmandic/face-api) (MIT), self-hosted in `public/vendor/face-1.7.15/` (script + 4 models, about 14 MB, cached after the first use; computers use the more accurate detector, phones the small one). For each face only a box and a "face code" (128 numbers) are sent: never a photo. The server groups faces into people (`photo-people`, a face joins the nearest person within distance 0.5, else starts a new one) and keeps each face in `photo-faces`. The couple can name, hide, merge ("Same person: put together") and correct ("Not this person") people. Faces are deleted with their photo, with the gallery, or with **Delete all face data**. Rules and thresholds: `lib/photos/faces.ts`; server: `lib/photos/facesServer.ts`; browser: `lib/photos/pages/faceJs.ts`; tests: `tests/photos-faces.test.ts`.

Scanning reads photos from storage, so the bucket's CORS policy needs `GET` (as for ZIP downloads). Speed depends on the device and its graphics chip: expect well under a second per photo on a recent computer, and a few seconds on phones, old laptops or machines without graphics acceleration (measured: about 3.5 s per photo in a test browser with no GPU).

## Sample photos

The landing page, `/photos/demo` (198 photos in seven albums: Mehendi, Haldi, Sangeet, Baraat, Wedding, Reception and Decor) and the share image (`public/photos/og.jpg`) use the photos in `public/photos/samples/` (`<name>.webp`, long edge 1400px, and `<name>-t.webp`, 640px). They are all CC0 / public domain, from the WordPress.org Photo Directory and rawpixel's public-domain collection; `lib/photos/samples.ts` lists each one with its source page, album and size. To add one: save both sizes there and add a line to that list (`tests/photos-pages.test.ts` checks the files exist).

## Not in version 1

Photographer accounts (many galleries per login), custom domains per gallery.
