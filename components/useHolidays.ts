"use client";

import { useEffect, useState } from "react";
import { getGeo, type GeoInfo } from "@/lib/geo-client";
import type { HolidayFile } from "@/lib/holidays";

/**
 * The reader's country, and its public holidays, fetched once per session.
 * Both come from files the browser already trusts: /api/geo (Vercel headers) and
 * a static JSON per country. No holiday API is called at runtime.
 */

const files = new Map<string, Promise<HolidayFile | null>>();

function holidayFile(code: string): Promise<HolidayFile | null> {
  let p = files.get(code);
  if (!p) {
    p = fetch(`/data/holidays/${code}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<HolidayFile>) : null))
      .catch(() => null);
    files.set(code, p);
  }
  return p;
}

export function useGeo(): GeoInfo | null {
  const [geo, setGeo] = useState<GeoInfo | null>(null);
  // asked for in the effect, never at module load: this component also renders on the
  // server, and a no-store fetch there turns a prerendered page dynamic at runtime
  useEffect(() => {
    let live = true;
    getGeo().then((g) => {
      if (live) setGeo(g);
    });
    return () => {
      live = false;
    };
  }, []);
  return geo;
}

export function useCountryHolidays(geo: GeoInfo | null): HolidayFile | null {
  const code = geo?.country ?? null;
  const [file, setFile] = useState<HolidayFile | null>(null);
  useEffect(() => {
    if (!code) {
      setFile(null);
      return;
    }
    let live = true;
    holidayFile(code).then((f) => {
      if (live) setFile(f);
    });
    return () => {
      live = false;
    };
  }, [code]);
  return file;
}
