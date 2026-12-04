/**
 * HostBook booking emails: Cloudflare Email Worker for *@in.pandoratemplates.com.
 * Sends each email, whole, to HostBook (/api/hostbook/inbound), which reads it and fills in the host's Airbnb booking.
 * No libraries, so it can be pasted straight into the Cloudflare dashboard editor. Setup: ../README.md.
 * Needs the secret HOSTBOOK_MAIL_SECRET (same value as on Hostinger; CRON_SECRET's value if that isn't set there).
 */
const worker = {
  async email(message, env) {
    if (message.rawSize > 5 * 1024 * 1024) { message.setReject("Message too large"); return; }
    const bytes = new Uint8Array(await new Response(message.raw).arrayBuffer());
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));

    // Cloudflare checks SPF/DKIM/DMARC before calling us and puts its own result first (mx.cloudflare.net).
    const first = message.headers.get("authentication-results") || "";
    const dmarcPass = /^\s*mx\.cloudflare\.net\b/i.test(first) && /\bdmarc=pass\b/i.test(first);

    const res = await fetch(env.HOSTBOOK_INBOUND_URL || "https://pandoratemplates.com/api/hostbook/inbound", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${env.HOSTBOOK_MAIL_SECRET}` },
      body: JSON.stringify({ to: message.to, raw: btoa(bin), dmarcPass, authResults: [first] }),
    });
    // Unknown addresses are dropped quietly; a server error makes Cloudflare log the failure.
    if (res.status >= 500) throw new Error(`HostBook returned ${res.status}`);
  },
};

export default worker;
