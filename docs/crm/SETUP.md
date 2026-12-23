# LeadFlow CRM (multi-company) at /CRM

- Sales pages: `/crm-software` (static: `public/crm-software.html`) and `/real-estate-crm` (`public/real-estate-crm.html`). `/crm` and `/CRM` open the app itself (rewrites ignore letter case).
- Sign up (free 14-day trial): `/CRM/signup.html`   Log in: `/CRM/login.html`   App: `/CRM`
- Platform admin (for the owner): `/CRM/admin.html`
- Server code: `app/api/crm/route.ts`. Data: MongoDB collections `crm_workspaces`, `crm_users`, `crm_leads`, `crm_settings`.
  The shop, checkout, payments and Payload admin are untouched.

## Real estate mode
Admins can switch a company to real estate mode in one click (Menu). See `docs/crm/REAL_ESTATE.md`.

## How companies are separated
Every user, lead and setting belongs to one workspace (company). Every database query is scoped to the logged-in user's workspace,
so one company can never read or change another's data (covered by automated tests).
The original single-company data is moved automatically, on first start, into an "internal" workspace (unlimited plan).

## Plans (limits set in `PLANS` in route.ts; prices in `lib/crm/billing.ts`)
| plan | price | users | leads |
|---|---|---|---|
| trial (14 days, then read-only) | free | 5 | 500 |
| starter | ₹499 a month | 3 | 2,000 |
| growth | ₹999 a month | 10 | 10,000 |
| internal (you) | | unlimited | unlimited |

Both paid plans include every feature (WhatsApp templates, reminders, Google Sheets sync, reports and real estate mode); they differ only in users, leads and, in real estate mode, units (500 or 5,000).

When a trial or "paid until" date passes, the company can still log in and read its data but changes are blocked (data is never deleted).

## Environment variables
- `CRM_SUPERADMINS`: your email(s), comma separated. Lets you open `/CRM/admin.html` to see every company, change its plan, set "paid until",
  extend a trial, or suspend it. **Set this, then redeploy.** It only works for a CRM user of your own internal company
  (the one with plan "internal"): signing up a new company with one of these emails gives no platform rights. If an
  email can't act as platform admin, the server log says so when the CRM first starts.
- `CRM_USERS`: only used when the CRM has no users at all (first install).
- `CRM_COMPANY`: name of your own internal workspace.
- Optional: `META_*` (live Meta leads, internal workspace only for now) and `SHEET_TOKEN` (old shared token, kept for your own sheet).
  Customers connect their own sheet inside the app (Menu → Meta leads & Google Sheet; needs `GOOGLE_SERVICE_ACCOUNT_JSON`, see `docs/crm/META_TO_SHEET_TO_CRM.md`). Each company also has its own token for the older Apps Script push (`GOOGLE_SHEETS_SETUP.md`).

## Taking payment
Self-serve: a company admin opens **Menu → Plan & billing**, picks Starter (₹499/month) or Growth (₹999/month) for 1, 3, 6 or 12 months and pays with Razorpay. The plan switches on at once, the Razorpay webhook confirms it even if the tab was closed, paying again extends from the current end date, and the admin gets a receipt email. Prices: `lib/crm/billing.ts`.
For a customer who pays you another way (UPI/bank), open `/CRM/admin.html` and set their plan and "paid until" date by hand.

## NOT built yet
- The site's `/terms` and `/privacy` pages are live; have them reviewed for the CRM, since it stores customers' leads' personal data.
- Email verification and "forgot password" emails (until then a company admin resets staff passwords under Manage users).
- Auto-renewing subscriptions (plans are paid for 1–12 months at a time), per-customer WhatsApp, white-label branding.
- Per-customer Meta Lead Ads: done through each company's own Google Sheet instead (`docs/crm/META_TO_SHEET_TO_CRM.md`); the direct Meta webhook still serves the internal workspace only.
