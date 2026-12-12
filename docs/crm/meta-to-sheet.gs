// Meta Lead Ads -> this Google Sheet (free). Adds every new lead from your Facebook Page's lead forms as a new row.
// 1. Fill in PAGE_ID and PAGE_TOKEN (a long-lived Page access token with the leads_retrieval permission).
// 2. Choose pullMetaLeads and press Run once (approve the permissions). The first run copies the leads Meta still keeps (about 90 days).
// 3. Triggers (clock icon) > Add trigger > pullMetaLeads > Time-driven > every 5 minutes.
const PAGE_ID = 'YOUR_PAGE_ID';
const PAGE_TOKEN = 'YOUR_PAGE_ACCESS_TOKEN';
const GRAPH = 'https://graph.facebook.com/v23.0/';
const FIRST_COLS = ['id', 'created_time', 'full_name', 'phone_number', 'email', 'campaign_name', 'adset_name', 'ad_name', 'form_name', 'platform'];
const TIME_BUDGET_MS = 4 * 60 * 1000; // stop well before Google's 6-minute limit; the next run carries on

function pullMetaLeads() {
  const started = Date.now();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return;
  try {
    const sh = SpreadsheetApp.getActive().getSheets()[0];
    if (sh.getLastRow() === 0) sh.appendRow(FIRST_COLS);
    const hdr = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
    if (hdr.indexOf('id') < 0) hdr.push('id');
    const idCol = hdr.indexOf('id') + 1, n = sh.getLastRow() - 1;
    const seen = new Set(n > 0 && idCol <= sh.getLastColumn() ? sh.getRange(2, idCol, n, 1).getValues().map(function (r) { return String(r[0]); }) : []);
    const props = PropertiesService.getScriptProperties();
    const since = Number(props.getProperty('since') || 0);
    const filter = encodeURIComponent(JSON.stringify([{ field: 'time_created', operator: 'GREATER_THAN', value: Math.max(0, since - 3600) }]));
    let newest = since, complete = true;
    const found = [];
    const forms = graph_(PAGE_ID + '/leadgen_forms?fields=id,name&limit=100', started);
    for (let i = 0; i < forms.length; i++) {
      if (Date.now() - started > TIME_BUDGET_MS) { complete = false; break; }
      const f = forms[i];
      graph_(f.id + '/leads?fields=id,created_time,campaign_name,adset_name,ad_name,platform,field_data&limit=100&filtering=' + filter, started).forEach(function (l) {
        if (seen.has(String(l.id))) return;
        seen.add(String(l.id));
        const row = { id: l.id, created_time: l.created_time, campaign_name: l.campaign_name || '', adset_name: l.adset_name || '', ad_name: l.ad_name || '', form_name: f.name || '', platform: l.platform || '' };
        (l.field_data || []).forEach(function (x) { row[x.name] = (x.values || []).join(', '); });
        found.push(row);
        newest = Math.max(newest, Math.floor(new Date(String(l.created_time).slice(0, 19) + 'Z').getTime() / 1000) || 0);
      });
    }
    if (found.length) {
      found.sort(function (a, b) { return String(a.created_time) < String(b.created_time) ? -1 : 1; });
      found.forEach(function (r) { Object.keys(r).forEach(function (k) { if (hdr.indexOf(k) < 0) hdr.push(k); }); });
      sh.getRange(1, 1, 1, hdr.length).setValues([hdr]);
      const out = found.map(function (r) { return hdr.map(function (k) { return r[k] == null ? '' : String(r[k]); }); });
      const range = sh.getRange(sh.getLastRow() + 1, 1, out.length, hdr.length);
      range.setNumberFormat('@'); // keep phone numbers like +91... as text
      range.setValues(out);
    }
    // Only move the bookmark forward when every form was read, so a cut-short run never skips a lead.
    if (complete && newest > since) props.setProperty('since', String(newest));
  } catch (e) {
    // A passing hiccup on Google's or Meta's side: log it and let the next run (5 minutes later) try again.
    // Anything else, such as an expired Meta token, still fails loudly so you get the email.
    if (isTransient_(e)) { console.warn('Skipped this run: ' + e.message); return; }
    throw e;
  } finally {
    lock.releaseLock();
  }
}

function graph_(path, started) {
  let url = GRAPH + path + '&access_token=' + encodeURIComponent(PAGE_TOKEN);
  const all = [];
  while (url) {
    const j = fetchJson_(url, started);
    if (j.error) {
      const err = new Error('Meta: ' + j.error.message);
      err.transient = !!j.error.is_transient || [1, 2, 4, 17, 32, 341, 613].indexOf(j.error.code) >= 0;
      throw err;
    }
    (j.data || []).forEach(function (x) { all.push(x); });
    url = j.paging && j.paging.next;
  }
  return all;
}

// Tries a request up to 3 times, waiting a little longer each time, when the network or Meta is briefly unavailable.
function fetchJson_(url, started) {
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) {
      if (Date.now() - started > TIME_BUDGET_MS) break;
      Utilities.sleep(2000 * attempt);
    }
    try {
      const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
      const code = res.getResponseCode();
      if (code >= 500 || code === 429) { lastErr = new Error('Meta answered HTTP ' + code); lastErr.transient = true; continue; }
      return JSON.parse(res.getContentText());
    } catch (e) {
      lastErr = e; lastErr.transient = true;
    }
  }
  throw lastErr || Object.assign(new Error('Out of time before Meta answered'), { transient: true });
}

function isTransient_(e) {
  if (e && e.transient) return true;
  const m = String(e && e.message || e);
  return /server error occurred|try again|timed out|timeout|Address unavailable|DNS error|Service invoked too many times|Service Spreadsheets failed|temporarily unavailable/i.test(m);
}
