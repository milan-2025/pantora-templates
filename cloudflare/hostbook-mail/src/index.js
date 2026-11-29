/**
 * HostBook booking emails: Cloudflare Email Worker for *@in.pandoratemplates.com.
 * Reads each email and posts it to HostBook (/api/hostbook/inbound), which fills in the host's Airbnb booking.
 * Deploy: see ../README.md.
 */
import PostalMime from "postal-mime";

export default {
  async email(message, env) {
    if (message.rawSize > 5 * 1024 * 1024) { message.setReject("Message too large"); return; }
    const raw = await new Response(message.raw).arrayBuffer();
    const mail = await PostalMime.parse(raw);

    // Cloudflare checks SPF/DKIM/DMARC before calling us and puts its own result FIRST (mx.cloudflare.net).
    // Later Authentication-Results headers come from other servers and are passed on only for reference.
    const first = message.headers.get("authentication-results") || "";
    const dmarcPass = /^\s*mx\.cloudflare\.net\b/i.test(first) && /\bdmarc=pass\b/i.test(first);
    const authResults = (mail.headers || []).filter((h) => /^(arc-)?authentication-results$/i.test(h.key)).map((h) => h.value).slice(0, 10);

    const res = await fetch(env.HOSTBOOK_INBOUND_URL || "https://pandoratemplates.com/api/hostbook/inbound", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${env.HOSTBOOK_MAIL_SECRET}` },
      body: JSON.stringify({
        to: message.to,
        from: (mail.from && mail.from.address) || message.from,
        subject: mail.subject || "",
        text: mail.text || "",
        html: mail.html || "",
        date: mail.date || "",
        dmarcPass,
        authResults: [first, ...authResults],
      }),
    });
    // Unknown addresses are dropped quietly; a server error makes Cloudflare report the failure.
    if (res.status >= 500) throw new Error(`HostBook returned ${res.status}`);
  },
};
