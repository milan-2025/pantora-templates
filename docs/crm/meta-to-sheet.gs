// Meta Lead Ads -> this Google Sheet (free). Adds every new lead from your Facebook Page's lead forms as a new row.
// 1. Fill in PAGE_ID and PAGE_TOKEN (a long-lived Page access token with the leads_retrieval permission).
// 2. Choose pullMetaLeads and press Run once (approve the permissions). The first run copies the leads Meta still keeps (about 90 days).
// 3. Triggers (clock icon) > Add trigger > pullMetaLeads > Time-driven > every 5 minutes.
const PAGE_ID = 'YOUR_PAGE_ID';
const PAGE_TOKEN = 'YOUR_PAGE_ACCESS_TOKEN';
const GRAPH = 'https://graph.facebook.com/v23.0/';
const FIRST_COLS = ['id', 'created_time', 'full_name', 'phone_number', 'email', 'campaign_name', 'adset_name', 'ad_name', 'form_name', 'platform'];

function pullMetaLeads() {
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
    let newest = since;
    const found = [];
    graph_(PAGE_ID + '/leadgen_forms?fields=id,name&limit=100').forEach(function (f) {
      graph_(f.id + '/leads?fields=id,created_time,campaign_name,adset_name,ad_name,platform,field_data&limit=100&filtering=' + filter).forEach(function (l) {
        if (seen.has(String(l.id))) return;
        seen.add(String(l.id));
        const row = { id: l.id, created_time: l.created_time, campaign_name: l.campaign_name || '', adset_name: l.adset_name || '', ad_name: l.ad_name || '', form_name: f.name || '', platform: l.platform || '' };
        (l.field_data || []).forEach(function (x) { row[x.name] = (x.values || []).join(', '); });
        found.push(row);
        newest = Math.max(newest, Math.floor(new Date(String(l.created_time).slice(0, 19) + 'Z').getTime() / 1000) || 0);
      });
    });
    if (!found.length) return;
    found.sort(function (a, b) { return String(a.created_time) < String(b.created_time) ? -1 : 1; });
    found.forEach(function (r) { Object.keys(r).forEach(function (k) { if (hdr.indexOf(k) < 0) hdr.push(k); }); });
    sh.getRange(1, 1, 1, hdr.length).setValues([hdr]);
    const out = found.map(function (r) { return hdr.map(function (k) { return r[k] == null ? '' : String(r[k]); }); });
    const range = sh.getRange(sh.getLastRow() + 1, 1, out.length, hdr.length);
    range.setNumberFormat('@'); // keep phone numbers like +91... as text
    range.setValues(out);
    props.setProperty('since', String(newest));
  } finally {
    lock.releaseLock();
  }
}

function graph_(path) {
  let url = GRAPH + path + '&access_token=' + encodeURIComponent(PAGE_TOKEN);
  const all = [];
  while (url) {
    const j = JSON.parse(UrlFetchApp.fetch(url, { muteHttpExceptions: true }).getContentText());
    if (j.error) throw new Error('Meta: ' + j.error.message);
    (j.data || []).forEach(function (x) { all.push(x); });
    url = j.paging && j.paging.next;
  }
  return all;
}
