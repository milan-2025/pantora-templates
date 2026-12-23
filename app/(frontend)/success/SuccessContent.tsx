"use client";

import { useEffect } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import confetti from "canvas-confetti";
import { ArrowRight, Download, ExternalLink, FileSpreadsheet, Gift, Mail, MessageCircle, Plus, Sparkles } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { LogoMark } from "@/components/Logo";
import { downloadPath, type ExtraItem } from "@/lib/deliverables";
import { PRODUCT_SLUG_ALIASES } from "@/lib/siteLinks";

/**
 * The next step after buying a sheet: the app made for the same job, which can import the sheet just bought.
 * The links carry utm tags, so the app records where the trial came from.
 */
const NEXT_STEP: Record<string, { title: string; text: string; cta: string; href: string }> = {
  wedding_planner_sheet: {
    title: "Plan it together, online",
    text: "Bring this sheet into the Online Wedding Planner: the whole family on one plan, payment reminders, RSVPs from a digital invite, and it works on every phone. Free for 31 days, no card needed.",
    cta: "Start the free trial",
    href: "/planner?v=family&utm_source=pandoratemplates&utm_medium=thank-you&utm_campaign=sheet-buyers",
  },
  workout_challenge: {
    title: "Get the app for your challenge",
    text: "Pandora Workout shows today's workout, keeps your streak and brings friends in to keep you going. Import this tracker in a tap. Your first challenge is free.",
    cta: "Try the app free",
    href: "/workout?utm_source=pandoratemplates&utm_medium=thank-you&utm_campaign=sheet-buyers",
  },
};

type Props = {
  paid: boolean;
  orderId: string;
  firstName: string;
  email: string;
  productName: string;
  productSlug: string;
  hasFile: boolean;
  googleSheetsCopyUrl: string | null;
  extras: ExtraItem[];
  whatsappHref: string | null;
  bonus: { title: string; hasFile: boolean; link: string | null } | null;
  addOns: { id: string; name: string; hasFile: boolean; googleSheetsCopyUrl: string | null; extras: ExtraItem[] }[];
};

/** Buttons for a product's "More files & links": a download for each file, and/or a button that opens each link. */
function ExtraButtons({ orderId, extras, addonId, size }: { orderId: string; extras: ExtraItem[]; addonId?: string; size?: "lg" }) {
  return extras.flatMap((x) => [
    x.hasFile && (
      <a
        key={`${x.id}-file`}
        href={downloadPath(orderId, { addonId, extraId: x.id })}
        className={buttonClasses({ variant: "teal", size, className: size ? "w-full" : "w-full sm:w-auto" })}
      >
        <Download className={size ? "size-5" : "size-4"} /> {x.label}
      </a>
    ),
    x.link && (
      <a
        key={`${x.id}-link`}
        href={x.link}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClasses({ variant: "outline", size, className: size ? "w-full" : "w-full sm:w-auto" })}
      >
        <ExternalLink className={size ? "size-5" : "size-4"} /> {x.hasFile ? `Open ${x.label}` : x.label}
      </a>
    ),
  ]);
}

export function SuccessContent(p: Props) {
  const nextStep = NEXT_STEP[p.productSlug] ?? NEXT_STEP[PRODUCT_SLUG_ALIASES[p.productSlug] ?? ""];
  useEffect(() => {
    if (!p.paid || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const colors = ["#3B1F4A", "#F2A93B", "#1F7A74", "#E0675A", "#FBE9C8"];
    confetti({ particleCount: 140, spread: 90, origin: { y: 0.6 }, colors });
    const t = setTimeout(() => {
      confetti({ particleCount: 70, angle: 60, spread: 70, origin: { x: 0 }, colors });
      confetti({ particleCount: 70, angle: 120, spread: 70, origin: { x: 1 }, colors });
    }, 500);
    return () => clearTimeout(t);
  }, [p.paid]);

  if (!p.paid) {
    return (
      <div className="w-full max-w-xl rounded-4xl bg-cream p-7 text-center shadow-lift md:p-10">
        <LogoMark className="mx-auto mb-5 size-16" />
        <h1 className="font-display text-4xl">We couldn&apos;t find a paid order</h1>
        <p className="mt-3 text-charcoal/75">
          If you&apos;ve just paid, check your email for your links, or message us and we&apos;ll sort it out right away.
        </p>
        <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {p.whatsappHref && (
            <a href={p.whatsappHref} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "teal" })}>
              <MessageCircle className="size-4" /> WhatsApp us
            </a>
          )}
          <Link href="/" className={buttonClasses({ variant: "outline" })}>
            Back to home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.85, rotate: -3 }}
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      transition={{ type: "spring", stiffness: 140, damping: 14 }}
      className="w-full max-w-xl rounded-4xl bg-cream p-7 text-center shadow-lift md:p-10"
    >
      <LogoMark className="mx-auto mb-5 size-20" animated />
      <h1 className="font-display text-4xl md:text-5xl">{p.firstName ? `Yay, ${p.firstName}!` : "Payment successful!"}</h1>
      <p className="mt-3 text-lg text-charcoal/80">
        <span className="font-semibold text-plum">{p.productName}</span> is unboxed and ready to use.
      </p>

      <div className="mt-8 grid gap-4">
        {p.hasFile && (
          <a href={`/api/download/${encodeURIComponent(p.orderId)}`} className={buttonClasses({ variant: "teal", size: "lg", className: "w-full" })}>
            <Download className="size-5" /> Download your file
          </a>
        )}
        {p.googleSheetsCopyUrl && (
          <a
            href={p.googleSheetsCopyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses({ variant: "primary", size: "lg", className: "w-full" })}
          >
            <FileSpreadsheet className="size-5" /> Copy to Google Sheets
          </a>
        )}
        <ExtraButtons orderId={p.orderId} extras={p.extras} size="lg" />
      </div>

      {p.addOns.length > 0 && (
        <div className="mt-6 space-y-3 text-left">
          {p.addOns.map((a) => (
            <div key={a.id} className="rounded-2xl bg-lavender p-5">
              <p className="flex items-center gap-2 font-semibold text-plum">
                <Plus className="size-5 text-teal" /> {a.name}
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                {a.hasFile && (
                  <a
                    href={`/api/download/${encodeURIComponent(p.orderId)}?item=addon-${encodeURIComponent(a.id)}`}
                    className={buttonClasses({ variant: "teal", className: "w-full sm:w-auto" })}
                  >
                    <Download className="size-4" /> Download
                  </a>
                )}
                {a.googleSheetsCopyUrl && (
                  <a href={a.googleSheetsCopyUrl} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "outline", className: "w-full sm:w-auto" })}>
                    <FileSpreadsheet className="size-4" /> Copy to Google Sheets
                  </a>
                )}
                <ExtraButtons orderId={p.orderId} extras={a.extras} addonId={a.id} />
              </div>
            </div>
          ))}
        </div>
      )}

      {p.bonus && (
        <div className="mt-6 rounded-2xl bg-sand p-5 text-left">
          <p className="flex items-center gap-2 font-semibold text-plum">
            <Gift className="size-5 text-marigold-deep" /> Your free bonus: {p.bonus.title}
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            {p.bonus.hasFile && (
              <a href={`/api/download/${encodeURIComponent(p.orderId)}?item=bonus`} className={buttonClasses({ variant: "plum", className: "w-full sm:w-auto" })}>
                <Download className="size-4" /> Download bonus
              </a>
            )}
            {p.bonus.link && (
              <a href={p.bonus.link} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "outline", className: "w-full sm:w-auto" })}>
                Open bonus
              </a>
            )}
          </div>
        </div>
      )}

      <div className="mt-7 flex items-start gap-3 rounded-2xl bg-lavender p-4 text-left text-sm text-charcoal">
        <Mail className="mt-0.5 size-5 shrink-0 text-coral" />
        <p>
          We&apos;ve also emailed these links to {p.email ? <b>{p.email}</b> : "you"}. Can&apos;t find it? Check your Promotions or
          Spam folder.
        </p>
      </div>

      {p.paid && nextStep && (
        <div className="mt-6 rounded-2xl border border-marigold/40 bg-cream p-5 text-left">
          <p className="flex items-center gap-2 font-serif text-lg text-plum">
            <Sparkles className="size-5 text-marigold" /> {nextStep.title}
          </p>
          <p className="mt-2 text-sm text-charcoal/80">{nextStep.text}</p>
          <a href={nextStep.href} className={buttonClasses({ variant: "plum", className: "mt-4 w-full sm:w-auto" })}>
            {nextStep.cta} <ArrowRight className="size-4" />
          </a>
        </div>
      )}

      <div className="mt-6 flex flex-col items-center justify-center gap-3 text-sm sm:flex-row">
        {p.whatsappHref && (
          <a href={p.whatsappHref} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 font-semibold text-teal">
            <MessageCircle className="size-4" /> Need help? WhatsApp us
          </a>
        )}
        <span className="hidden text-charcoal/30 sm:inline">·</span>
        <Link href="/" className="font-medium text-plum hover:text-teal">
          Back to home
        </Link>
      </div>
      <p className="mt-6 font-mono text-xs text-charcoal/70">Order ID: {p.orderId}</p>
    </motion.div>
  );
}
