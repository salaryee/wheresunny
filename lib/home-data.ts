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

/**
 * The board's own order, popular tab first, then the region tabs: the ticker's
 * fallback seats are the destinations this screen already calls popular, so a city
 * with too few views is replaced by a place the reader would have found anyway.
 */
export function popularSlugs(board: BoardTab[]): string[] {
  const tabs = [...board].sort((a, b) => (a.id === "popular" ? -1 : b.id === "popular" ? 1 : 0));
  const out: string[] = [];
  const seen = new Set<string>();
  for (const tab of tabs) {
    for (const row of tab.rows) {
      if (seen.has(row.slug)) continue;
      seen.add(row.slug);
      out.push(row.slug);
    }
  }
  return out;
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
