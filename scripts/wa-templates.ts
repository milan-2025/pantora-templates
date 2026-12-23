/**
 * Sends the wedding messages to Meta for approval (npm run wa-templates). Without --send it only prints them.
 * Needs WA_TOKEN and WA_BUSINESS_ID (the WhatsApp Business Account id) in the environment.
 */
import { TEMPLATES, templateForApproval, type WaKind, type WaLang } from "../lib/waAuto/core";

const send = process.argv.includes("--send"), { WA_TOKEN, WA_BUSINESS_ID, WA_GRAPH_VERSION = "v25.0" } = process.env;
if (send && (!WA_TOKEN || !WA_BUSINESS_ID)) { console.error("Set WA_TOKEN and WA_BUSINESS_ID first."); process.exit(1); }
for (const kind of Object.keys(TEMPLATES) as WaKind[]) for (const lang of ["en", "hi"] as WaLang[]) {
  const t = templateForApproval(kind, lang);
  if (!send) { console.log(JSON.stringify(t, null, 2)); continue; }
  const r = await fetch(`https://graph.facebook.com/${WA_GRAPH_VERSION}/${WA_BUSINESS_ID}/message_templates`, { method: "POST", headers: { authorization: `Bearer ${WA_TOKEN}`, "content-type": "application/json" }, body: JSON.stringify(t) });
  const j = (await r.json().catch(() => ({}))) as { status?: string; error?: { message?: string; error_user_msg?: string } };
  console.log(`${t.name} (${lang}): ${r.ok ? j.status ?? "sent" : `refused: ${j.error?.error_user_msg ?? j.error?.message ?? r.status}`}`);
}
