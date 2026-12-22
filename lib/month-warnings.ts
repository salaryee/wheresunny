import { CITIES } from "./data";
import { holidayPool } from "./holiday-table";
import { clearestWeekInMonth } from "./region-board";
import { monthOutlook } from "./signal";
import type { City, Lang } from "./types";
import {
  VACATION_WARN_MIN_RAIN,
  type VacationWarningCell,
} from "./vacation-picks";

/**
 * The rainy-season half of `몇 월에 떠나세요?` — the cities to skip in the chosen month,
 * and the clearer month to go instead.
 *
 * Everything here is read from the same NASA POWER monthly averages as the rest of the
 * site (`monthOutlook` over the 52 weekly cells); nothing is a hand-picked list:
 *   · candidates — the language's popular pool (`holidayPool`: KO fame ≥ 2.7, EN Tier 1),
 *     under the same 5°C–35.5°C guard the picks use, so a frozen month is not sold as rain;
 *   · the bar — a city enters only when its weekly rainy days, rounded to the one decimal
 *     the row prints, reach 3.0 (VACATION_WARN_MIN_RAIN). A month where nobody clears it
 *     shows no warning block;
 *   · the order — wet load = rainy days + (weekly rain mm ÷ 30), so the rainy days decide
 *     first and a downpour-heavy month moves ahead of a drizzle-heavy one: October's Da Nang
 *     is 3.6 rainy days but 190 mm a week, and a days-only sort sank it to third behind
 *     Phuket (4.3 days, 72 mm) and Boracay (3.7 days, 67 mm);
 *   · the alternative — `bestMonthFor` picks the city's clearest month under the same
 *     guard (fewest rainy days → least rain → highest comfort) and its clearest week, so
 *     the warning row opens the city at the month it recommends instead.
 *
 * Server-only: it reads the 239-city dataset once per process. The browser re-filters the
 * stored cells by trip-length reach and departure city in `pickVacationWarnings`.
 */

/** one rainy day's worth of weekly rain (mm) in the wet-load score */
export const WET_MM_EQUIV = 30;

const COLD_HI = 5;
const HOT_HI = 35.5;

export type BestMonth = { month: number; week: number };

const BEST = new Map<string, BestMonth>();

/** the city's clearest month (0–11) and that month's clearest week, under the 5°C–35.5°C guard */
export function bestMonthFor(city: City): BestMonth {
  const hit = BEST.get(city.slug);
  if (hit) return hit;
  let best: BestMonth | null = null;
  let bestKey: [number, number, number] | null = null;
  for (let m = 0; m < 12; m += 1) {
    const o = monthOutlook(city, m);
    if (!o || o.tmax < COLD_HI || o.tmax >= HOT_HI) continue;
    const key: [number, number, number] = [o.rain, o.mm, -o.score];
    if (
      !bestKey ||
      key[0] < bestKey[0] - 1e-9 ||
      (Math.abs(key[0] - bestKey[0]) <= 1e-9 &&
        (key[1] < bestKey[1] - 1e-9 ||
          (Math.abs(key[1] - bestKey[1]) <= 1e-9 && key[2] < bestKey[2])))
    ) {
      bestKey = key;
      best = { month: m, week: clearestWeekInMonth(city, m) };
    }
  }
  // every city has at least one month inside the guard; the fallback keeps the type honest
  const picked = best ?? { month: 0, week: clearestWeekInMonth(city, 0) };
  BEST.set(city.slug, picked);
  return picked;
}

/** the month's pool cities in a clear rainy season, wettest first (server-side, per language) */
export function monthWarningCells(month: number, lang: Lang = "ko"): VacationWarningCell[] {
  const pool = holidayPool(lang);
  const minRain10 = Math.round(VACATION_WARN_MIN_RAIN * 10);
  const rows: { cell: VacationWarningCell; load: number }[] = [];
  CITIES.forEach((c, i) => {
    if (!pool.has(c.slug)) return;
    const o = monthOutlook(c, month);
    if (!o || o.tmax < COLD_HI || o.tmax >= HOT_HI) return;
    const rain10 = Math.round(o.rain * 10);
    if (rain10 < minRain10) return;
    const mm10 = Math.round(o.mm * 10);
    const best = bestMonthFor(c);
    const load = rain10 + mm10 / WET_MM_EQUIV;
    rows.push({ cell: [i, rain10, mm10, best.month, best.week], load });
  });
  rows.sort((a, b) => b.load - a.load || b.cell[1] - a.cell[1] || a.cell[0] - b.cell[0]);
  return rows.map((r) => r.cell);
}
