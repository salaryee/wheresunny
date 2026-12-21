"use client";

import { useEffect, useState } from "react";
import { getGeo, type GeoInfo } from "@/lib/geo-client";
import { HOLIDAY_FILE_MISSING, type HolidayFile } from "@/lib/holidays";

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
  return useHolidayFile(geo?.country ?? null);
}

/** one country's holiday file by ISO-2 code — the origin's own, or the destination's */
export function useHolidayFile(code: string | null | undefined): HolidayFile | null {
  const raw = code ? code.toUpperCase() : null;
  // a country with no holiday file is not requested at all (no 404 in the console)
  const key = raw && !HOLIDAY_FILE_MISSING.has(raw) ? raw : null;
  const [state, setState] = useState<{ code: string | null; file: HolidayFile | null }>({ code: null, file: null });
  useEffect(() => {
    if (!key) {
      setState({ code: null, file: null });
      return;
    }
    let live = true;
    holidayFile(key).then((f) => {
      if (live) setState({ code: key, file: f });
    });
    return () => {
      live = false;
    };
  }, [key]);
  // a file for another code is never handed out while the new one is loading
  return state.code === key ? state.file : null;
}
