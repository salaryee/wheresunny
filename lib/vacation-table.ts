import { CITIES } from "./data";
import { HOLIDAY_REGIONS } from "./holiday-picks";
import type { VacationCell, VacationTable } from "./vacation-picks";
import { clearestWeekInMonth } from "./region-board";
import { monthOutlook } from "./signal";

/**
 * The monthly candidate table behind "휴가 기간별 가장 맑은 곳" (Content B).
 *
 * Server-only: reads the 239-city dataset once per process and keeps, for each of the
 * twelve months and each of the ten regions, the four clearest cities — ranked the way
 * the card ranks them (fewest rainy days per week, then least rain, then the highest
 * comfort score). Four per region leaves slack for the departure city sitting on top
 * of its own region.
 *
 * The guard is the monthly pages' own: a month whose daytime high stays under 5°C or
 * reaches 35.5°C is not sold as a clear trip (February's Beijing is dry at 4°C, and
 * July's Doha is dry at 42°C — neither is a beach month).
 */

const COLD_HI = 5;
const HOT_HI = 35.5;
/** per region per month — one more than the three rows shown, for origin exclusion */
export const VACATION_TOP = 4;

let ALL: VacationTable | null = null;

export function vacationTable(): VacationTable {
  if (ALL) return ALL;
  const table: VacationTable = {};
  for (let m = 0; m < 12; m += 1) {
    const buckets: VacationCell[][] = HOLIDAY_REGIONS.map((region) => {
      const rows: { cell: VacationCell; key: [number, number, number, number] }[] = [];
      CITIES.forEach((c, i) => {
        if (c.region !== region) return;
        const o = monthOutlook(c, m);
        if (!o || o.tmax < COLD_HI || o.tmax >= HOT_HI) return;
        const rain = Math.round(o.rain * 10);
        const mm = Math.round(o.mm * 10);
        const comfort = Math.round(o.score);
        rows.push({
          cell: [i, rain, mm, Math.round(o.tmax * 10), comfort, clearestWeekInMonth(c, m)],
          key: [rain, mm, -comfort, i],
        });
      });
      rows.sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1] || a.key[2] - b.key[2] || a.key[3] - b.key[3]);
      return rows.slice(0, VACATION_TOP).map((r) => r.cell);
    });
    table[m] = buckets;
  }
  ALL = table;
  return table;
}
