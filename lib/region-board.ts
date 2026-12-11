import { CITIES } from "./data";
import { monthOutlook, roundTemp, signalFor, type SignalKey } from "./signal";
import type { City, Lang } from "./types";

/**
 * The home board, by region: for next month, the places in each part of the world
 * that look best, and the ones the rainy season is about to hit.
 *
 * Both lists are read off the same 52 weekly cells every other screen uses, so a
 * row can never disagree with the city page it opens.
 */

export type BoardPick = { slug: string; k: SignalKey; hi: number; lo: number; rain: number };

export type BoardTab = { id: string; label: string; good: BoardPick[]; wet: BoardPick[] };

type TabDef = { id: string; ko: string; en: string; regions: string[] };

export const BOARD_TABS: TabDef[] = [
  { id: "asia", ko: "아시아", en: "Asia", regions: ["southeast-asia", "east-asia", "south-asia", "middle-east"] },
  { id: "europe", ko: "유럽", en: "Europe", regions: ["europe"] },
  { id: "americas", ko: "미주·카리브", en: "Americas", regions: ["north-america", "latin-america", "caribbean"] },
  { id: "oceania", ko: "오세아니아·섬", en: "Oceania", regions: ["oceania"] },
];

/** which tab a departure city belongs to — the board opens on the region you fly from */
export function tabForRegion(region: string | undefined): string {
  const hit = BOARD_TABS.find((t) => t.regions.includes(region ?? ""));
  return hit ? hit.id : BOARD_TABS[0].id;
}

type Row = { city: City; o: NonNullable<ReturnType<typeof monthOutlook>> };

function pick(city: City, o: Row["o"]): BoardPick {
  return { slug: city.slug, k: signalFor(o), hi: roundTemp(o.tmax), lo: roundTemp(o.tmin), rain: Math.round(o.rain * 10) / 10 };
}

/**
 * ☀️ the go list: dry, warm enough to be outside, and a high weather fit.
 * If a region has fewer than three, the next-best dry places fill in rather than
 * leaving a hole — but never a place the data calls rainy or freezing.
 */
function pickGood(rows: Row[]): Row[] {
  const out = rows
    .filter((r) => r.o.rain < 2.5 && r.o.tmax > 10 && r.o.score >= 78)
    .sort((a, b) => b.o.score - a.o.score)
    .slice(0, 3);
  if (out.length < 3) {
    const rest = rows
      .filter((r) => !out.includes(r) && r.o.tmax > 10 && r.o.rain < 3.5)
      .sort((a, b) => b.o.score - a.o.score);
    out.push(...rest.slice(0, 3 - out.length));
  }
  if (out.length < 3) {
    const rest = rows.filter((r) => !out.includes(r)).sort((a, b) => a.o.rain - b.o.rain || b.o.score - a.o.score);
    out.push(...rest.slice(0, 3 - out.length));
  }
  return out;
}

/**
 * 🌧️ the caution list: the rainy season at its worst. Near-ties are broken by how
 * good the place gets in its own season, so a famous destination people might be
 * about to book wins the slot over an equally wet name nobody is going to.
 */
function pickWet(rows: Row[], avoid: Row[]): Row[] {
  const wet = rows.filter((r) => !avoid.includes(r) && r.o.rain >= 3.5);
  const pool = wet.length
    ? wet
    : rows.filter((r) => !avoid.includes(r)).sort((a, b) => b.o.rain - a.o.rain).slice(0, 4);
  return pool
    .sort((a, b) => b.o.rain - a.o.rain || b.city.best[0][2] - a.city.best[0][2])
    .slice(0, 2);
}

export function regionBoard(lang: Lang, month: number): BoardTab[] {
  const rowsByRegion = new Map<string, Row[]>();
  for (const city of CITIES) {
    const o = monthOutlook(city, month);
    if (!o) continue;
    const list = rowsByRegion.get(city.region) ?? [];
    list.push({ city, o });
    rowsByRegion.set(city.region, list);
  }

  return BOARD_TABS.map((tab) => {
    const rows = tab.regions.flatMap((region) => rowsByRegion.get(region) ?? []);
    const good = pickGood(rows);
    const wet = pickWet(rows, good);
    return {
      id: tab.id,
      label: lang === "ko" ? tab.ko : tab.en,
      good: good.map((r) => pick(r.city, r.o)),
      wet: wet.map((r) => pick(r.city, r.o)),
    };
  });
}
