import { CITIES } from "./data";
import { monthOutlook, nextMonth, roundTemp, signalFor, type SignalKey } from "./signal";
import { regionBoard, tabForRegion, type BoardTab } from "./region-board";
import type { Lang } from "./types";

export type OutlookMap = Record<string, { k: SignalKey; hi: number; lo: number }>;

/**
 * Everything the home screen needs, read once on the server from the same weekly
 * cells the city screen draws: next month's region board, the per-city outlook the
 * search list shows, and the tab that matches the departure city.
 */
export function homeBoard(
  lang: Lang,
  fromSlug: string,
  now: Date = new Date()
): { month: number; board: BoardTab[]; outlooks: OutlookMap; initialTab: string } {
  const month = nextMonth(now);

  const outlooks: OutlookMap = {};
  for (const c of CITIES) {
    const o = monthOutlook(c, month);
    if (!o) continue;
    outlooks[c.slug] = { k: signalFor(o), hi: roundTemp(o.tmax), lo: roundTemp(o.tmin) };
  }

  return {
    month,
    board: regionBoard(lang, month),
    outlooks,
    initialTab: tabForRegion(CITIES.find((c) => c.slug === fromSlug)?.region),
  };
}

export function cityIndex() {
  return CITIES.map((c) => ({
    slug: c.slug,
    en: c.en,
    ko: c.ko,
    cEn: c.countryEn,
    cKo: c.countryKo,
    lat: c.lat,
    best: c.best[0][2],
  }));
}
