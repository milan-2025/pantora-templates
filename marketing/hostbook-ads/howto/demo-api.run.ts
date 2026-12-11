/**
 * The real HostBook API (app/api/hostbook) on the in-memory test database, at http://localhost:3999.
 * Email, Cloudinary and payments are stubbed as in the tests. Only for recording the how-to video:
 *   npx vitest run --config marketing/hostbook-ads/howto/vitest.config.mts
 * It runs until stopped.
 */
import { it, vi } from "vitest";
import http from "node:http";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/brevo", () => ({ sendWithBrevo: vi.fn(async () => ({ sent: true })) }));
vi.mock("cloudinary", () => ({
  v2: {
    config: () => ({ cloud_name: "demo", api_key: "k", api_secret: "s" }),
    utils: { api_sign_request: () => "sig", private_download_url: (id: string) => `http://localhost:3999/files/${id}` },
    url: (id: string) => `http://localhost:3999/files/${id}`,
    uploader: { destroy: async () => ({}) },
  },
}));
import { fakePayload } from "../../../tests/plannerFakePayload";
import { makeFakeDb } from "../../../tests/fakeMongo";
vi.mock("@/lib/cms/queries", () => ({ getPayloadClient: async () => fakePayload }));
import { NextRequest } from "next/server";

const mongo = makeFakeDb();
Object.defineProperty(fakePayload.db, "connection", { value: { db: mongo }, enumerable: false });
process.env.PAYLOAD_SECRET = "demo-secret";
process.env.PAYMENT_PROVIDER = "mock";

/** A made-up Airbnb calendar feed: any calendar link containing "airbnb" gets these demo bookings (dates from today). */
const day = (n: number) => { const d = new Date(Date.now() + 5.5 * 3600_000 + n * 86400_000); return d.toISOString().slice(0, 10).replace(/-/g, ""); };
const event = (uid: string, a: number, b: number, last4: string) =>
  `BEGIN:VEVENT\r\nDTSTART;VALUE=DATE:${day(a)}\r\nDTEND;VALUE=DATE:${day(b)}\r\nUID:${uid}@airbnb.com\r\nSUMMARY:Reserved\r\n` +
  `DESCRIPTION:Reservation URL: https://www.airbnb.co.in/hosting/reservations/details/HM${uid}\\nPhone Number (Last 4 Digits): ${last4}\r\nEND:VEVENT\r\n`;
const demoIcal = () => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Airbnb Inc//Hosting Calendar//EN\r\n` +
  event("DEMO2KQ8", 2, 5, "4417") + event("DEMO7TW3", 9, 12, "0932") + event("DEMO5RX1", 16, 18, "7781") + `END:VCALENDAR\r\n`;
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: any, init?: any) => {
  const url = String(input?.url ?? input);
  if (/airbnb/.test(url)) return new Response(demoIcal(), { headers: { "content-type": "text/calendar" } });
  return realFetch(input, init);
}) as typeof fetch;

it("serves the demo API", async () => {
  const route: any = await import("../../../app/api/hostbook/[...path]/route");
  const server = http.createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const url = new URL(req.url ?? "/", "http://localhost:3000");
    const path = url.pathname.replace(/^\/api\/hostbook\/?/, "");
    try {
      const nreq = new NextRequest(url, {
        method: req.method, headers: req.headers as Record<string, string>,
        body: chunks.length && req.method !== "GET" ? Buffer.concat(chunks) : undefined,
      });
      const r: Response = await route[req.method ?? "GET"](nreq, { params: Promise.resolve({ path: path.split("/").filter(Boolean) }) });
      const headers: Record<string, string> = {};
      r.headers.forEach((v, k) => { headers[k] = v; });
      res.writeHead(r.status, headers).end(Buffer.from(await r.arrayBuffer()));
      console.log(req.method, path, r.status);
    } catch (e) {
      console.error(req.method, path, e);
      res.writeHead(500).end(JSON.stringify({ error: String(e) }));
    }
  });
  await new Promise<void>((ok) => server.listen(3999, ok));
  console.log("demo API on http://localhost:3999");
  await new Promise(() => {});
});
