# Meta lead form → Google Sheet → CRM

Leads from a Facebook / Instagram lead form land in a Google Sheet, and LeadFlow reads that sheet by itself every few minutes. Nobody copies anything by hand, and no script or secret key goes into the sheet for the CRM part.

```
Meta lead form ──(1)──▶ Google Sheet ──(2)──▶ LeadFlow CRM
                Zapier / Make / Pabbly,          the CRM reads the sheet:
                or the free Apps Script          • every 5 minutes (cron job)
                (docs/crm/meta-to-sheet.gs)      • every 3 minutes while someone has the CRM open
                                                 • at once with "Sync now"
```

## One-time server setup (platform owner)

Do this once for the whole site. Every company in the CRM then uses the same Google key.

1. **Make a Google service account.** In [Google Cloud Console](https://console.cloud.google.com/) create (or pick) a project, then:
   - APIs & Services → Library → **Google Sheets API** → Enable.
   - IAM & Admin → Service accounts → Create service account (any name, e.g. `leadflow-reader`, no roles needed).
   - Open it → Keys → Add key → Create new key → JSON. A `.json` file downloads.
2. **Add the key to the server.** In Hostinger → Node.js → Environment variables add `GOOGLE_SERVICE_ACCOUNT_JSON` with the whole contents of that file. (If the panel doesn't accept the line breaks, put the file through a base64 encoder and paste that instead; both work.) Redeploy / restart.
   - Alternative: `GOOGLE_SERVICE_ACCOUNT_EMAIL` and `GOOGLE_PRIVATE_KEY` as two variables.
3. **Add the cron job.** hPanel → Advanced → Cron jobs, every 5 minutes:
   ```
   curl -s -H "Authorization: Bearer YOUR_CRON_SECRET" https://pandoratemplates.com/CRM/api.php?r=sheet_cron
   ```
   (`CRON_SECRET` is the one the other scheduled jobs already use.) The answer looks like `{"companies":3,"added":5,"errors":0}`.

Without step 3 the sheet is still read while someone has the CRM open and with "Sync now"; the cron job makes it run when nobody is logged in.

## Company setup (each CRM admin)

In the CRM: **Menu → 🔗 Meta leads & Google Sheet**. Customers get the full click-by-click version (Zapier, Make/Pabbly, the free script with how to get a Page ID and token, testing, troubleshooting, FAQ) at `/CRM/meta-sheet-guide.html`, linked from that screen.

1. **Get the Meta leads into a sheet** (skip if you already have one that fills itself). Pick one:
   - **No code:** Zapier, Make or Pabbly Connect. Trigger *Facebook Lead Ads → New Lead*, action *Google Sheets → Create Spreadsheet Row*. Map the form fields to columns.
   - **Free:** in the sheet open Extensions → Apps Script and paste [`meta-to-sheet.gs`](meta-to-sheet.gs) (the CRM shows it with a Copy button). Fill in:
     - `PAGE_ID`: your Facebook Page's ID (Page → About → Page transparency, or Meta Business Suite → Settings).
     - `PAGE_TOKEN`: a long-lived **Page** access token with `leads_retrieval`, `pages_show_list`, `pages_read_engagement` and `pages_manage_ads` (Graph API Explorer → your app → Get Page Access Token, then extend it in the Access Token Debugger; a System User token from Business Settings never expires). The person/system user must also be allowed in the Page's *Leads Access* settings.

     Press Run once (pick `pullMetaLeads`, approve), then Triggers → Add trigger → `pullMetaLeads`, Time-driven, every 5 minutes. It writes one row per lead with `id, created_time, full_name, phone_number, email, campaign_name, adset_name, ad_name, form_name, platform` plus any extra questions, and never writes the same lead twice.
2. **Share the sheet** with the email the CRM shows (the service account) as **Viewer**.
3. **Paste the sheet's link** (open the right tab first, so the link has its `#gid=`), choose whether to bring in the rows already there, and press **Connect sheet**.

The dialog then shows the last check, how many leads came in, and any problem (for example "No access to this sheet"), with **Sync now**, **Use another sheet** and **Stop syncing**.

## How rows become leads

- Row 1 must be the headings. Name, phone, email, campaign, ad set, ad and date are matched by heading (`full_name` / `Name` / `first_name`+`last_name`, `phone_number` / `Phone` / `Mobile` / `WhatsApp`, `email`, `campaign_name`, …). Meta's `p:+91…` phone format is understood. Every other column is kept on the lead as an extra field.
- Rows from a Meta form (it has `adset_name`, `form_name`, `platform`, a Meta `l:` id …) get the source **Meta Lead Ads**; others get **Google Sheet**.
- A lead whose phone or email is already in the CRM is skipped. New leads are shared round-robin among the team, like other imports.
- The CRM remembers the last row it read. Deleting a lead in the CRM does not bring it back from the sheet. If rows are inserted, sorted or deleted above that row it finds its place again, or checks every row once more (duplicates are still skipped).
- At most 500 rows are read per check; the rest follow in the next one.
- Each connection appears in **Menu → Import history & undo**, so a wrong sheet can be undone in one go.
- When the plan's lead limit is reached, the CRM stops at that row and continues after an upgrade.

## The older way

**Other way: the sheet sends new rows to the CRM** in the same dialog is the earlier Apps Script push (see `GOOGLE_SHEETS_SETUP.md`). It still works, and is the fallback while the server has no Google key. The direct Meta webhook (`/CRM/api.php?r=webhook`, `META_*` variables) also still delivers into the internal company.

## Code

- `lib/crm/sheetSync.ts`: reading the sheet with the service account, and `planSync` (which rows are new).
- `app/api/crm/route.ts`: `syncSheet`, the `sheet_status` / `sheet_connect` / `sheet_sync` / `sheet_disconnect` actions and the `sheet_cron` job. The connection is stored on the company (`crm_workspaces.sheetSync`).
- `public/CRM/index.html`: the dialog (`openInteg`) and the embedded copy of `meta-to-sheet.gs` (a test checks that the two copies match).
- Tests: `tests/crm-sheet-sync.test.ts`.
