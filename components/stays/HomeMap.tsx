"use client";
import { useEffect, useRef, useState } from "react";
import { inr } from "@/lib/stays/core";
import MapView from "./MapView";

type Pt = { code: string; slug: string; title: string; approx: { lat: number; lng: number }; place: string; price: { from: number | null } | null; cover: { src: string } | null; maxGuests: number | null; bedrooms: number | null };
type Cfg = { tileUrl: string; attribution: string; defaultLat: number; defaultLng: number; defaultZoom: number };

/** Map of every listed stay at its approximate position, with price pins where prices are shown. */
export function HomeMap({ points, cfg, className = "h-[460px]" }: { points: Pt[]; cfg: Cfg; className?: string }) {
  // The map's code and tiles are a big part of the page: load them only when the map is close to the screen.
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el || near) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setNear(true); io.disconnect(); } }, { rootMargin: "400px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);
  if (!near) return <div ref={box} className={`${className} rounded-2xl bg-neutral-100`} aria-hidden="true" />;
  return (
    <MapView
      cfg={cfg}
      className={className}
      points={points.map((p) => ({
        key: p.code, lat: p.approx.lat, lng: p.approx.lng, title: p.title, label: p.price?.from ? inr(p.price.from) : undefined,
        sub: [p.place, p.maxGuests ? `${p.maxGuests} guests` : "", p.bedrooms ? `${p.bedrooms} bedrooms` : ""].filter(Boolean).join(" · "),
        href: `/stay/${p.slug}`, image: p.cover?.src || null,
      }))}
    />
  );
}
