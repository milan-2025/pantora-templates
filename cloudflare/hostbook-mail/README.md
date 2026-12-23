# HostBook booking emails: Cloudflare setup (once)

**Status: done (29 Nov 2026).** Worker `hostbook-mail` is deployed with its secret, Email Routing is on for
`in.pandoratemplates.com`, and the catch-all sends to the Worker. Tested end to end. Checked again 4 Dec 2026: the `in.pandoratemplates.com` MX records point to Cloudflare
(`route1/2/3.mx.cloudflare.net`) and `/api/hostbook/inbound` is answering. The steps below are only
needed again on a new Cloudflare account or domain.

Hosts forward Airbnb's emails to their private address `b-<code>@in.pandoratemplates.com`. Cloudflare receives them
on the `in.` subdomain (mail for the main domain is untouched) and this Worker posts each one to
`https://pandoratemplates.com/api/hostbook/inbound`, which fills in the booking (`lib/hostbook/mailbox.ts`).

## 1. A shared secret
Make a long random text, different from `CRON_SECRET`. Put it in **Hostinger → Node.js → Environment variables** as
`HOSTBOOK_MAIL_SECRET`, then rebuild. (Until it is set the site still accepts `CRON_SECRET`'s value and logs a warning
each time, but then the Worker and the cron jobs share one secret.)

## 2. Create the Worker (dashboard, no install needed)
**Workers & Pages → Create → Worker** (start from "Hello World"), name it `hostbook-mail`, **Deploy**, then
**Edit code**: replace everything with `src/index.js` and **Deploy** again. Under **Settings → Variables and secrets**
add a **Secret** `HOSTBOOK_MAIL_SECRET` with the same value as on Hostinger.
(Command line alternative: `npx wrangler login`, `npx wrangler secret put HOSTBOOK_MAIL_SECRET`, `npx wrangler deploy`.)

## 3. Turn on Email Routing for the subdomain
Cloudflare dashboard → **pandoratemplates.com → Email → Email Routing**:
1. **Settings → Subdomains → Add subdomain**: `in` (Cloudflare adds the MX and SPF records for `in.pandoratemplates.com`).
2. **Routing rules → Catch-all address → Edit**: Action **Send to a Worker**, Worker `hostbook-mail`, for the
   `in.pandoratemplates.com` subdomain. Save and enable.

## 4. Check
HostBook → More → **Booking emails** → copy your address, forward any old Airbnb confirmation email to it.
Within a minute it shows under **Recent emails**. In Cloudflare, **Email Routing → Activity log** shows each delivery.
