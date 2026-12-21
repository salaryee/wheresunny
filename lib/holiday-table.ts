import { CITIES } from "./data";
import { HOLIDAY_REGIONS, HOLIDAY_TOP, type HolidayCell, type HolidayTable } from "./holiday-picks";

/**
 * The weekly candidate table behind the holiday card.
 *
 * Server-only: it reads the 239-city dataset once per process and keeps, for each of
 * the 52 weeks and each of the ten regions, the three clearest cities — ranked the
 * way the card ranks them (fewest rainy days, then least rain, then the highest
 * comfort score). Three per region is enough because the card only ever shows two
 * short-haul and one long-haul row: even when the departure city itself sits on top
 * of its region, a second and third are there to take its place.
 *
 * The temperature guard is the one the site's grade and monthly pages use: a week
 * whose daytime high stays under 5°C or reaches 35.5°C is never sold as the clearest
 * week (February's Beijing is dry at 4°C, and July's Doha is dry at 42°C — neither
 * is a beach week).
 */

const COLD_GUARD = 5;
const HOT_GUARD = 35.5;

let ALL: HolidayTable | null = null;

export function holidayTable(): HolidayTable {
  if (ALL) return ALL;
  const table: HolidayTable = {};
  for (let w = 1; w <= 52; w++) {
    const buckets: HolidayCell[][] = HOLIDAY_REGIONS.map((region) => {
      const rows: { cell: HolidayCell; key: [number, number, number, number] }[] = [];
      CITIES.forEach((c, i) => {
        if (c.region !== region) return;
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
    table[w] = buckets;
  }
  ALL = table;
  return table;
}

/** only the weeks a page actually shows — the Korean home needs three, not fifty-two */
export function holidayTableFor(weeks: number[]): HolidayTable {
  const all = holidayTable();
  const out: HolidayTable = {};
  for (const w of weeks) if (all[w]) out[w] = all[w];
  return out;
}
