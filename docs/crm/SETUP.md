# LeadFlow CRM (multi-company) at /CRM

- Product pages: `/crm-software` (`public/crm-software.html`) and `/real-estate-crm` (`public/real-estate-crm.html`). `/crm` and `/CRM` open the app itself.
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
  extend a trial, or suspend it. **Set this, then redeploy.**
- `CRM_USERS`: only used when the CRM has no users at all (first install).
- `CRM_COMPANY`: name of your own internal workspace.
- Optional: `META_*` (live Meta leads, internal workspace only for now) and `SHEET_TOKEN` (old shared token, kept for your own sheet).
  Customers each get their own Google Sheets token inside the app (Menu > Google Sheets sync).

## Taking payment
Self-serve: a company admin opens **Menu → Plan & billing**, picks Starter or Growth for 1, 3, 6 or 12 months and pays with Razorpay. The plan switches on at once, the Razorpay webhook confirms it even if the tab was closed, and paying again extends from the current end date. You can still set a plan and "paid until" date by hand in `/CRM/admin.html` (for example after a UPI or bank payment).

## NOT built yet (needed before a public launch)
- Terms of Service, Privacy Policy and consent wording (have these written/reviewed; the app stores customers' leads' personal data).
- Email verification and "forgot password" emails (until then a company admin resets staff passwords under Manage users).
- Auto-renewing subscriptions (today each payment covers a fixed 1 to 12 months), per-customer Meta Lead Ads connection, per-customer WhatsApp, white-label branding.
