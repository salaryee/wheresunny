import { CITIES } from "./data";
import { HOLIDAY_FALLBACK_INDEX, HOLIDAY_REGIONS } from "./holiday-picks";
import { monthWarningCells } from "./month-warnings";
import type { VacationCell, VacationTable } from "./vacation-picks";
import { clearestWeekInMonth } from "./region-board";
import { monthOutlook } from "./signal";
import { holidayPool, HOLIDAY_SAFETY_TOP } from "./holiday-table";
import type { Lang } from "./types";

/**
 * The monthly candidate table behind the "월별" (By month) mode.
 *
 * Server-only: reads the 239-city dataset once per process and keeps, for each of the
 * twelve months and each of the ten regions, the clearest cities — the candidate pool
 * the card's 60/25/15 ranker (lib/reco.ts) re-orders — bucketed in weather order
 * (fewest rainy days per week, then least rain, then the highest comfort score).
 * VACATION_TOP is 10 since 2026-12-23: the monthly section shows 5
 * rows (mobile) / 6 tiles (PC 3×2) by default and expands with `더 보기` to 12, with
 * slack for the departure city sitting on top of its own region.
 *
 * Each cell carries the month's comfort score twice: the rounded integer the section
 * has always shown (`comfort`) and the one-decimal score × 10 (`w10`) the 60/25/15
 * recommendation score weights as W (lib/reco.ts) — a month at 59.6 must not round
 * up to 60 and slip past the guard.
 *
 * The candidates are the language's popularity pool, the same one the holiday card
 * draws (lib/holiday-table.ts: KO the well-known-outbound shortlist at fame >= 2.7,
 * EN the 52 Tier 1 cities) — a weather ranking over all 239 kept returning obscure
 * places that repeat on every month chip. Each month also carries a whole-dataset
 * safety bucket at HOLIDAY_FALLBACK_INDEX (the highest-comfort cities of all 239), read
 * only when the pool cannot fill the three rows.
 *
 * The guard is the monthly pages' own: a month whose daytime high stays under 5°C or
 * reaches 35.5°C is not sold as a clear trip (February's Beijing is dry at 4°C, and
 * July's Doha is dry at 42°C — neither is a beach month).
 *
 * Each month also carries its rainy-season warnings (`warnings`, lib/month-warnings.ts):
 * the popular-pool cities whose rounded weekly rainy days reach 3.0 in that month,
 * wettest first by wet load. The browser filters them by trip-length reach and departure
 * city, the same reach the picks use — one table, both halves of `몇 월에 떠나세요?`.
 */

const COLD_HI = 5;
const HOT_HI = 35.5;
/** per region per month — enough for the expanded 12 (default 5/6 + `더 보기`), with slack for origin exclusion */
export const VACATION_TOP = 10;

const CACHE: Partial<Record<Lang, VacationTable>> = {};

export function vacationTable(lang: Lang = "ko"): VacationTable {
  const hit = CACHE[lang];
  if (hit) return hit;
  const pool = holidayPool(lang);
  const table: VacationTable = {};
  for (let m = 0; m < 12; m += 1) {
    const buckets: VacationCell[][] = HOLIDAY_REGIONS.map((region) => {
      const rows: { cell: VacationCell; key: [number, number, number, number] }[] = [];
      CITIES.forEach((c, i) => {
        if (c.region !== region) return;
        if (!pool.has(c.slug)) return;
        const o = monthOutlook(c, m);
        if (!o || o.tmax < COLD_HI || o.tmax >= HOT_HI) return;
        const rain = Math.round(o.rain * 10);
        const mm = Math.round(o.mm * 10);
        const comfort = Math.round(o.score);
        const w10 = Math.round(o.score * 10);
        rows.push({
          cell: [i, rain, mm, Math.round(o.tmax * 10), comfort, clearestWeekInMonth(c, m), w10],
          key: [rain, mm, -comfort, i],
        });
      });
      rows.sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1] || a.key[2] - b.key[2] || a.key[3] - b.key[3]);
      return rows.slice(0, VACATION_TOP).map((r) => r.cell);
    });

    // the safety bucket: all 239 under the same guard, highest comfort first
    const safety: { cell: VacationCell; key: [number, number, number, number] }[] = [];
    CITIES.forEach((c, i) => {
      const o = monthOutlook(c, m);
      if (!o || o.tmax < COLD_HI || o.tmax >= HOT_HI) return;
      const comfort = Math.round(o.score);
      const rain = Math.round(o.rain * 10);
      const mm = Math.round(o.mm * 10);
      safety.push({
        cell: [i, rain, mm, Math.round(o.tmax * 10), comfort, clearestWeekInMonth(c, m), Math.round(o.score * 10)],
        key: [-comfort, rain, mm, i],
      });
    });
    safety.sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1] || a.key[2] - b.key[2] || a.key[3] - b.key[3]);
    buckets[HOLIDAY_FALLBACK_INDEX] = safety.slice(0, HOLIDAY_SAFETY_TOP).map((r) => r.cell);

    table[m] = { picks: buckets, warnings: monthWarningCells(m, lang) };
  }
  CACHE[lang] = table;
  return table;
}
