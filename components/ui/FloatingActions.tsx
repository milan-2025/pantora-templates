"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { MessageCircle } from "lucide-react";
import { formatINR } from "@/lib/format";
import { useCurrentPrice } from "@/components/landing/LiveData";

/** WhatsApp bubble, plus (on product pages) a mobile sticky buy bar that appears after the hero. */
export function FloatingActions({
  whatsappHref,
  buy,
}: {
  whatsappHref?: string | null;
  buy?: { href: string; price: number; label: string } | null;
}) {
  const [show, setShow] = useState(false);
  // On phones the bubble waits until the visitor scrolls, so it never sits on top of the hero's text and buttons.
  const late = useLateOnPhones();
  // Calculators keep their result in a bar at the bottom on phones (ResultBar); the bubble sits above it.
  const [resultBar, setResultBar] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- read the page once, after hydration
  useEffect(() => setResultBar(!!document.querySelector("[data-result-bar]")), []);
  // On product pages the live price wins (offer ending, referral discount).
  const current = useCurrentPrice({ active: false, price: buy?.price ?? 0, regularPrice: buy?.price ?? 0 });

  useEffect(() => {
    if (!buy) return;
    const onScroll = () => {
      const pricing = document.getElementById("pricing");
      const pastHero = window.scrollY > window.innerHeight * 0.8;
      // hide the bar while the pricing card itself is on screen
      const r = pricing?.getBoundingClientRect();
      const pricingVisible = r ? r.top < window.innerHeight && r.bottom > 0 : false;
      setShow(pastHero && !pricingVisible);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [buy]);

  return (
    <>
      {whatsappHref && (
        <motion.a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp"
          initial={{ scale: 0 }}
          animate={{ scale: late ? 0 : 1, bottom: show || resultBar ? 92 : 20 }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
          className="fixed right-4 z-40 grid size-14 place-items-center rounded-full bg-teal text-cream shadow-lift transition-transform hover:scale-105 md:right-6 md:bottom-6!"
        >
          <MessageCircle className="size-7" strokeWidth={2.5} />
        </motion.a>
      )}

      <AnimatePresence>
        {buy && show && (
          <motion.div
            initial={{ y: 120 }}
            animate={{ y: 0 }}
            exit={{ y: 120 }}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
            className="fixed inset-x-0 bottom-0 z-40 border-t border-plum/10 bg-cream/95 px-4 py-3 shadow-[0_-8px_24px_-12px_rgb(59_31_74/0.25)] backdrop-blur md:hidden"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="leading-tight">
                <div className="font-display text-2xl text-plum">{current.pending ? "\u00a0" : formatINR(current.price)}</div>
                <div className="text-xs text-charcoal/70">One-time · Instant download</div>
              </div>
              <Link
                href={buy.href}
                className="rounded-full bg-marigold px-5 py-3 text-sm font-semibold text-plum shadow-soft active:scale-95"
              >
                {buy.label} →
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/** True on phones until the page has been scrolled a little (used to hold back floating buttons). */
export function useLateOnPhones() {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const upd = () => setLate(mq.matches && window.scrollY < window.innerHeight * 0.5);
    upd();
    window.addEventListener("scroll", upd, { passive: true });
    mq.addEventListener("change", upd);
    return () => { window.removeEventListener("scroll", upd); mq.removeEventListener("change", upd); };
  }, []);
  return late;
}

/** A plain floating link that, on phones, only appears once the visitor scrolls (server pages can use it). */
export function LateFab({ href, label, className, children }: { href: string; label: string; className: string; children: ReactNode }) {
  const late = useLateOnPhones();
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className={`${className} transition-[opacity,transform] duration-200 ${late ? "pointer-events-none scale-0 opacity-0" : ""}`}>
      {children}
    </a>
  );
}
