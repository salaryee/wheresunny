import { CITIES } from "./data";
import { HOLIDAY_FALLBACK_INDEX, HOLIDAY_REGIONS, HOLIDAY_TOP, type HolidayCell, type HolidayTable } from "./holiday-picks";
import { popularPool } from "./region-board";
import { TIER1_CITY_SLUGS } from "./seo-allowlist";
import type { Lang } from "./types";

/**
 * The weekly candidate table behind the holiday card.
 *
 * Server-only: it reads the 239-city dataset once per process and keeps, for each of
 * the 52 weeks and each of the ten regions, the clearest cities — the candidate pool
 * the card's 60/25/15 ranker (lib/reco.ts) re-orders — bucketed in weather order
 * (fewest rainy days, then least rain, then the highest comfort score). The table
 * keeps HOLIDAY_TOP (10) per region since 2026-12-23: the card's
 * standalone sections show 5 rows (mobile) / 6 tiles (PC 3×2) by default and expand
 * with `더 보기` to 12, so a region has to carry more than the old three rows.
 *
 * Candidates come from the language's popularity pool, not from all 239 cities
 * (2026-12-23). Ranking by weather alone over the whole catalogue kept returning the
 * same obscure names (`치앙마이·방콕·리장` · `Santiago·Mexico City·Lima`) whichever tab
 * or chip was chosen — a 3-row card is a shortlist of places people actually book:
 *   · ko — `popularPool()` at the `fame >= 2.3` cut, the 4-tier table's S and A
 *     tiers (69 cities — global icons plus well-known leisure destinations). The bare
 *     pool is not a shortlist: POPULAR_KO carries all 239 cities (C 1.0 like 리장 or
 *     치앙라이 included), which is fine for the boards that sort by fame and no filter
 *     at all for a weather-ranked card; (2026-12-24: cut lowered from 2.7 to 2.3 with
 *     the 4-tier fame table — A is the new "well-known" line);
 *   · en — the 52 Tier 1 city overviews (`TIER1_CITY_SLUGS`).
 *
 * When the pool cannot fill a region's list under the temperature guard, the week
 * still carries a whole-dataset safety bucket (HOLIDAY_FALLBACK_INDEX, the clearest of
 * all 239 by comfort) so a row is never empty; the picker only reads it then and never
 * falls back to the same region's low-demand cities.
 *
 * The temperature guard is the one the site's grade and monthly pages use: a week
 * whose daytime high stays under 5°C or reaches 35.5°C is never sold as the clearest
 * week (February's Beijing is dry at 4°C, and July's Doha is dry at 42°C — neither
 * is a beach week).
 */

const COLD_GUARD = 5;
const HOT_GUARD = 35.5;

/** KO pool cut: S and A of the 4-tier fame table (lib/fame.ts, 2026-12-24) */
export const KO_POOL_MIN_FAME = 2.3;
/** whole-dataset safety candidates each week keeps (comfort first) */
export const HOLIDAY_SAFETY_TOP = 8;

/** the slugs a language may recommend */
export function holidayPool(lang: Lang): Set<string> {
  if (lang === "ko") return new Set(popularPool(KO_POOL_MIN_FAME).map((e) => e.city.slug));
  return new Set<string>(TIER1_CITY_SLUGS);
}

const CACHE: Partial<Record<Lang, HolidayTable>> = {};

export function holidayTable(lang: Lang = "ko"): HolidayTable {
  const hit = CACHE[lang];
  if (hit) return hit;
  const pool = holidayPool(lang);
  const table: HolidayTable = {};
  for (let w = 1; w <= 52; w++) {
    const buckets: HolidayCell[][] = HOLIDAY_REGIONS.map((region) => {
      const rows: { cell: HolidayCell; key: [number, number, number, number] }[] = [];
      CITIES.forEach((c, i) => {
        if (c.region !== region) return;
        if (!pool.has(c.slug)) return;
        const k = c.weeks[w - 1];
        if (!k || k.tmax < COLD_GUARD || k.tmax >= HOT_GUARD) return;
        const rain = Math.round(k.rain * 10);
        const mm = Math.round(k.mm * 10);
        const score = Math.round(k.score);
        rows.push({
          cell: [i, rain, mm, Math.round(k.tmax * 10), Math.round(k.tmin * 10), Math.round(k.rh), score],
          key: [rain, mm, -score, i],
        });
      });
      rows.sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1] || a.key[2] - b.key[2] || a.key[3] - b.key[3]);
      return rows.slice(0, HOLIDAY_TOP).map((r) => r.cell);
    });

    // the safety bucket: all 239 under the same guard, highest comfort first
    const safety: { cell: HolidayCell; key: [number, number, number, number] }[] = [];
    CITIES.forEach((c, i) => {
      const k = c.weeks[w - 1];
      if (!k || k.tmax < COLD_GUARD || k.tmax >= HOT_GUARD) return;
      const rain = Math.round(k.rain * 10);
      const mm = Math.round(k.mm * 10);
      const score = Math.round(k.score);
      safety.push({
        cell: [i, rain, mm, Math.round(k.tmax * 10), Math.round(k.tmin * 10), Math.round(k.rh), score],
        key: [-score, rain, mm, i],
      });
    });
    safety.sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1] || a.key[2] - b.key[2] || a.key[3] - b.key[3]);
    buckets[HOLIDAY_FALLBACK_INDEX] = safety.slice(0, HOLIDAY_SAFETY_TOP).map((r) => r.cell);

    table[w] = buckets;
  }
  CACHE[lang] = table;
  return table;
}

/** only the weeks a page actually shows — the home needs three, not fifty-two */
export function holidayTableFor(weeks: number[], lang: Lang = "ko"): HolidayTable {
  const all = holidayTable(lang);
  const out: HolidayTable = {};
  for (const w of weeks) if (all[w]) out[w] = all[w];
  return out;
}
