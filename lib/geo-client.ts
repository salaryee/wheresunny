"use client";

/**
 * One cached call to /api/geo per page load, shared by every component that needs
 * it (departure city, temperature unit, holiday country). The route returns nothing
 * outside Vercel, in which case the app keeps its language defaults.
 */
export type GeoInfo = {
  country: string | null;
  city: string | null;
  slug: string | null;
  unit: "c" | "f";
  korean: boolean;
};

const FALLBACK: GeoInfo = { country: null, city: null, slug: null, unit: "c", korean: false };

let cached: Promise<GeoInfo> | null = null;

export function getGeo(): Promise<GeoInfo> {
  // the browser is the only place this question has an answer
  if (typeof window === "undefined") return Promise.resolve(FALLBACK);
  if (!cached) {
    cached = fetch("/api/geo", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<GeoInfo>) : FALLBACK))
      .catch(() => FALLBACK);
  }
  return cached;
}
