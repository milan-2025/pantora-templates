"use client";

import { useEffect, useState } from "react";
import { api, type Cred, type Plan } from "./api";

type Rzp = new (o: Record<string, unknown>) => { open(): void };
const RANK = ["basic", "premium", "royal"];
const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

function loadRazorpay() {
  const w = window as unknown as { Razorpay?: Rzp };
  if (w.Razorpay) return Promise.resolve(w.Razorpay);
  return new Promise<Rzp>((ok, no) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => (w.Razorpay ? ok(w.Razorpay) : no(new Error("Couldn't load the payment window")));
    s.onerror = () => no(new Error("Couldn't load the payment window. Check your connection."));
    document.head.appendChild(s);
  });
}

/** The invite's plans: one payment covers the PDF invites and the invite website. `ensure` saves the invite first. */
export function Checkout({ current, need, ensure, onPaid }: { current: string | null; need?: string; ensure: () => Promise<Cred>; onPaid: (plan: string) => void }) {
  const [cfg, setCfg] = useState<{ plans: Plan[]; months: number } | null>(null);
  const [pick, setPick] = useState("premium"), [email, setEmail] = useState(""), [phone, setPhone] = useState("");
  const [code, setCode] = useState(""), [total, setTotal] = useState<number | null>(null);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState("");

  useEffect(() => { api<{ plans: Plan[]; months: number }>("GET", "/shaadi/plans").then(setCfg).catch(() => setMsg("Couldn't load the plans. Please refresh.")); }, []);
  const plans = (cfg?.plans ?? []).filter((p) => RANK.indexOf(p.id) > (current ? RANK.indexOf(current) : -1) && (!need || RANK.indexOf(p.id) >= RANK.indexOf(need)));
  const plan = plans.find((p) => p.id === pick) ?? plans[0];
  const had = cfg?.plans.find((p) => p.id === current);
  const price = plan ? (total ?? Math.max(0, plan.price - (had?.price ?? 0))) : 0;

  const apply = async () => {
    if (!plan) return;
    setMsg("");
    try { const r = await api<{ total: number }>("POST", "/shaadi/quote", { plan: plan.id, coupon: code.trim().toUpperCase() }); setTotal(r.total); setMsg(code.trim() ? "Code applied" : ""); }
    catch (e) { setTotal(null); setMsg((e as Error).message); }
  };
  const pay = async () => {
    if (!plan || busy) return;
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setMsg("Please enter your email, so we can send your private edit link."); return; }
    setBusy(true); setMsg("");
    try {
      const cred = await ensure();
      const o = await api<{ orderId: string; clientData: Record<string, unknown> | null }>("POST", `/shaadi/checkout/${cred.slug}`, { plan: plan.id, coupon: code.trim().toUpperCase(), email: email.trim(), phone }, cred);
      const verify = async (p: unknown) => {
        try { const r = await api<{ plan: string }>("POST", `/shaadi/verify/${cred.slug}`, p, cred); onPaid(r.plan); }
        catch { setMsg("Payment received. We are confirming it: refresh this page in a minute."); }
        setBusy(false);
      };
      if (!o.clientData) { await verify({ razorpay_order_id: o.orderId }); return; }
      const Razorpay = await loadRazorpay();
      new Razorpay({ ...o.clientData, order_id: o.orderId, name: "Pandora Templates", theme: { color: "#3B1F4A" }, handler: verify, modal: { ondismiss: () => setBusy(false) } }).open();
    } catch (e) { setMsg((e as Error).message); setBusy(false); }
  };

  if (!cfg) return <p className="text-sm text-muted">{msg || "Loading plans…"}</p>;
  if (!plan) return null;
  return (
    <div>
      <div role="radiogroup" aria-label="Plan" className="grid gap-2">
        {plans.map((p) => (
          <label key={p.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${p.id === plan.id ? "border-plum bg-white ring-1 ring-plum" : "border-line bg-white"}`}>
            <input type="radio" name="plan" checked={p.id === plan.id} onChange={() => { setPick(p.id); setTotal(null); setMsg(""); }} className="mt-1 accent-[#3b1f4a]" />
            <span className="flex-1 text-sm">
              <span className="flex justify-between gap-3 font-semibold text-plum"><span>{p.name}</span><span>{inr(Math.max(0, p.price - (had?.price ?? 0)))}</span></span>
              <span className="text-muted">{RANK.indexOf(p.id) >= 1 ? "A personal PDF for every family, with only their events" : "One PDF invite for everyone"}. Includes your invite website. {cfg.months} months.</span>
            </span>
          </label>
        ))}
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <input className="field" type="email" autoComplete="email" placeholder="Your email" aria-label="Your email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="field" type="tel" autoComplete="tel" placeholder="Mobile (optional)" aria-label="Mobile number, optional" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </div>
      {!had && (
        <div className="mt-2 flex gap-2">
          <input className="field" placeholder="Coupon code" aria-label="Coupon code" value={code} onChange={(e) => setCode(e.target.value)} />
          <button type="button" className="btn" onClick={apply}>Apply</button>
        </div>
      )}
      <button type="button" className="btn btn-pri mt-3 w-full" disabled={busy} onClick={pay}>{busy ? "Opening payment…" : `Pay ${inr(price)}`}</button>
      <p role="status" className="mt-2 min-h-5 text-sm text-maroon">{msg}</p>
    </div>
  );
}
