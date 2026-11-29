# HostBook booking emails: Cloudflare setup (once)

Hosts forward Airbnb's emails to their private address `b-<code>@in.pandoratemplates.com`. Cloudflare receives them
on the `in.` subdomain (mail for the main domain is untouched) and this Worker posts each one to
`https://pandoratemplates.com/api/hostbook/inbound`, which fills in the booking (`lib/hostbook/mailbox.ts`).

## 1. A shared secret
Make a long random text. Put it in **Hostinger → Node.js → Environment variables** as `HOSTBOOK_MAIL_SECRET`
(if you skip this, the site uses `CRON_SECRET` instead), then rebuild.

## 2. Deploy the Worker (from this folder, on any computer with Node)
```
npm install
npx wrangler login
npx wrangler secret put HOSTBOOK_MAIL_SECRET   # paste the same secret
npx wrangler deploy
```
Or in the dashboard: **Workers & Pages → Create → Worker**, name it `hostbook-mail`, paste `src/index.js`
(the dashboard editor can't install `postal-mime`, so the command line is easier), and add the secret under
**Settings → Variables and secrets**.

## 3. Turn on Email Routing for the subdomain
Cloudflare dashboard → **pandoratemplates.com → Email → Email Routing**:
1. **Settings → Subdomains → Add subdomain**: `in` (Cloudflare adds the MX and SPF records for `in.pandoratemplates.com`).
2. **Routing rules → Catch-all address → Edit**: Action **Send to a Worker**, Worker `hostbook-mail`, for the
   `in.pandoratemplates.com` subdomain. Save and enable.

## 4. Check
HostBook → More → **Booking emails** → copy your address, forward any old Airbnb confirmation email to it.
Within a minute it shows under **Recent emails**. In Cloudflare, **Email Routing → Activity log** shows each delivery.
