import { CITIES } from "./data";
import { monthOutlook, nextMonth, roundTemp, signalFor, type SignalKey } from "./signal";
import { regionBoard, type BoardTab } from "./region-board";
import type { Lang } from "./types";

export type OutlookMap = Record<string, { k: SignalKey; hi: number; lo: number }>;

/**
 * Everything the home screen needs, read once on the server from the same weekly
 * cells the city screen draws: next month's popular board and the per-city outlook
 * the search list shows.
 */
export function homeBoard(
  lang: Lang,
  now: Date = new Date()
): { month: number; board: BoardTab[]; outlooks: OutlookMap } {
  const month = nextMonth(now);

  const outlooks: OutlookMap = {};
  for (const c of CITIES) {
    const o = monthOutlook(c, month);
    if (!o) continue;
    outlooks[c.slug] = { k: signalFor(o), hi: roundTemp(o.tmax), lo: roundTemp(o.tmin) };
  }

  return { month, board: regionBoard(lang, month), outlooks };
}

export function cityIndex() {
  return CITIES.map((c) => ({
    slug: c.slug,
    en: c.en,
    ko: c.ko,
    cEn: c.countryEn,
    cKo: c.countryKo,
    cc: c.cc,
    lat: c.lat,
    best: c.best[0][2],
  }));
}
