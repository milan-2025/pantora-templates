"use client";
/** The listing's map on its public page: the real pin, or (approximate) a pin moved a few hundred metres with an area circle. */
import MapView from "@/components/stays/MapView";

const CFG = { tileUrl: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", attribution: "&copy; OpenStreetMap contributors", defaultLat: 22.6, defaultLng: 79, defaultZoom: 4 };

export function ListingMap({ lat, lng, exact, title }: { lat: number; lng: number; exact: boolean; title: string }) {
  return (
    <MapView
      points={[{ key: "here", lat, lng, title }]}
      cfg={{ ...CFG, defaultLat: lat, defaultLng: lng, defaultZoom: exact ? 15 : 14 }}
      mode="public"
      exact={exact}
      accent="#1f5f5b"
      selected="here"
      showCard={false}
      fit={false}
      className="h-[360px] bg-white"
    />
  );
}
