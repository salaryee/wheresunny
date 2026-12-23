import { HOLIDAY_FALLBACK_INDEX, HOLIDAY_REGIONS, nearRegionsFor } from "./holiday-picks";
import type { CityIndexEntry } from "./home-types";
import type { Lang } from "./types";

/**
 * "휴가 기간별 가장 맑은 곳" — the monthly board's new answer: pick how long you can
 * travel and which month, and see the three clearest places within reach.
 *
 * The duration is a reach limit, not a different weather model:
 *   · 3~4일 / 3–4 days — short-haul only (KO: 동아시아·동남아; EN: the departure's
 *     own region);
 *   · 5~6일 / 5–6 days — short + mid-haul (KO: 동아시아·동남아 + 오세아니아·중동;
 *     EN: the departure's region and the ones next door);
 *   · 7일+ / 7+ days — every region, long-haul (Europe, the Americas, Africa …) included.
 *
 * Every number comes from the monthly cells in the same 52-week table the rest of the
 * site draws (`lib/vacation-table.ts`, server-only). The table is bucketed by the ten
 * regions per month, so this module stays pure and the browser can re-rank in place
 * when the departure changes — no request.
 */

export const VACATION_TIERS = ["short", "mid", "long"] as const;
export type VacationTier = (typeof VACATION_TIERS)[number];

/** [cityIndex, rainy days/wk ×10, rain mm/wk ×10, daytime high ×10, comfort, clearest week of the month] */
export type VacationCell = [number, number, number, number, number, number];

/** [cityIndex, rainy days/wk ×10, rain mm/wk ×10, best month 0–11, clearest week of that best month] */
export type VacationWarningCell = [number, number, number, number, number];

/**
 * One month of the monthly section's table:
 *   · picks — one bucket per HOLIDAY_REGIONS entry (clearest first), then the whole-dataset
 *     safety bucket at HOLIDAY_FALLBACK_INDEX;
 *   · warnings — the month's popular pool cities in a clear rainy season (rounded weekly
 *     rain ≥ 3.0 days), ranked wettest first by wet load (rainy days + mm/week ÷ 30).
 */
export type VacationMonthTable = {
  picks: VacationCell[][];
  warnings: VacationWarningCell[];
};

/** month 0–11 → that month's picks and rainy-season warnings */
export type VacationTable = Partial<Record<number, VacationMonthTable>>;

export type VacationPick = {
  slug: string;
  /** index into the home city index */
  idx: number;
  rain: number;
  mm: number;
  hi: number;
  comfort: number;
  /** the clearest week of the chosen month — where the card opens */
  week: number;
};

/** a city to skip this month, with the clearer month the row recommends instead */
export type VacationWarning = {
  slug: string;
  idx: number;
  /** rainy days per week averaged over the chosen month (real numbers, one decimal shown) */
  rain: number;
  mm: number;
  /** 0–11: the city's clearest month under the same 5°C–35.5°C guard */
  bestMonth: number;
  /** the clearest week of that best month — where the warning row opens */
  bestWeek: number;
};

/** the weekly rainy-day bar a month must clear to carry an `이 달은 비 잦아요` warning */
export const VACATION_WARN_MIN_RAIN = 3.0;
/** how many rainy-season traps a month shows at most (the contrast column holds up to 3) */
export const VACATION_WARN_COUNT = 3;

/**
 * The regions a trip of this length can reach from a departure region. The Korean
 * home always departs Korea, so its sets are fixed; the English home follows the
 * departure's region (its own region for a short trip, its neighbours for a longer one).
 */
export function vacationRegions(tier: VacationTier, lang: Lang, originRegion: string): string[] {
  if (lang === "ko") {
    if (tier === "short") return ["east-asia", "southeast-asia"];
    if (tier === "mid") return ["east-asia", "southeast-asia", "oceania", "middle-east"];
    return [...HOLIDAY_REGIONS];
  }
  const origin = originRegion || "europe";
  if (tier === "short") return [origin];
  if (tier === "mid") return nearRegionsFor(origin, "en");
  return [...HOLIDAY_REGIONS];
}

/** the widening order searched when a tier's own regions cannot fill three places */
const WIDEN: Record<VacationTier, VacationTier[]> = {
  short: ["short", "mid", "long"],
  mid: ["mid", "long"],
  long: ["long"],
};

/** clearing order inside one month: fewest rainy days → least rain → highest comfort → index */
function byVacation(a: VacationCell, b: VacationCell): number {
  return a[1] - b[1] || a[2] - b[2] || b[4] - a[4] || a[0] - b[0];
}

/**
 * The clearest places for a month and trip length, up to `limit` (default 12: the
 * section shows 5/6 by default and 12 after `더 보기`). The departure city is never
 * offered, and the Korean home keeps its outbound promise (no Korean cities). The
 * tier's own reach always comes first — 3~4일 stays short-haul even when it returns
 * fewer than the limit; the next longer trip's reach is searched only when the tier
 * cannot fill the three-place minimum under the temperature guard, and if even that
 * leaves the list short, the month's whole-dataset safety bucket (comfort first) fills it.
 */
export function pickVacationCities(
  table: VacationTable,
  month: number,
  tier: VacationTier,
  cityIndex: CityIndexEntry[],
  lang: Lang,
  originSlug: string,
  originRegion: string,
  /** how many cities to return — 5/6 by default in the section, 12 after `더 보기` */
  limit = 12
): VacationPick[] {
  const monthTable = table[month];
  if (!monthTable) return [];
  const buckets = monthTable.picks;
  const excluded = (c: CityIndexEntry) => c.slug === originSlug || (lang === "ko" && c.cc === "KR");

  const seen = new Set<number>();
  const picks: VacationPick[] = [];
  const take = (cells: VacationCell[]) => {
    for (const cell of cells) {
      if (picks.length >= limit) break;
      if (seen.has(cell[0])) continue;
      seen.add(cell[0]);
      const c = cityIndex[cell[0]];
      if (!c || excluded(c)) continue;
      picks.push({
        slug: c.slug,
        idx: cell[0],
        rain: cell[1] / 10,
        mm: cell[2] / 10,
        hi: cell[3] / 10,
        comfort: cell[4],
        week: cell[5],
      });
    }
  };
  for (let s = 0; s < WIDEN[tier].length; s += 1) {
    if (picks.length >= limit) break;
    // a wider reach only papers over a shortfall below the three-place minimum; the
    // chosen tier's own reach is the promise (3~4일 = short-haul only)
    if (s > 0 && picks.length >= 3) break;
    const step = WIDEN[tier][s];
    const regions = new Set(vacationRegions(step, lang, originRegion));
    const cells: VacationCell[] = [];
    HOLIDAY_REGIONS.forEach((r, i) => {
      if (regions.has(r) && buckets[i]) cells.push(...buckets[i]);
    });
    cells.sort(byVacation);
    take(cells);
  }
  // never an empty row: the whole-dataset bucket built comfort-first when the reach is exhausted
  if (picks.length < 3 && buckets[HOLIDAY_FALLBACK_INDEX]) take(buckets[HOLIDAY_FALLBACK_INDEX]);
  return picks;
}

/**
 * The month's rainy-season traps inside the same trip-length reach: the popular pool cities
 * whose weekly rainy days reach 3.0 or more (rounded to the one decimal the row shows),
 * wettest first. A warning is never a city already offered as a pick. Empty when no city
 * in reach clears the bar — a dry month carries no `이 달은 비 잦아요` block at all.
 */
export function pickVacationWarnings(
  table: VacationTable,
  month: number,
  tier: VacationTier,
  cityIndex: CityIndexEntry[],
  lang: Lang,
  originSlug: string,
  originRegion: string,
  /** indices already shown as recommended picks — never warned twice in one month */
  excludeIdx: Set<number>,
  limit = VACATION_WARN_COUNT
): VacationWarning[] {
  const monthTable = table[month];
  if (!monthTable) return [];
  const reach = new Set(vacationRegions(tier, lang, originRegion));
  const out: VacationWarning[] = [];
  for (const cell of monthTable.warnings) {
    if (out.length >= limit) break;
    if (excludeIdx.has(cell[0])) continue;
    const c = cityIndex[cell[0]];
    if (!c || !reach.has(c.region)) continue;
    if (c.slug === originSlug || (lang === "ko" && c.cc === "KR")) continue;
    out.push({
      slug: c.slug,
      idx: cell[0],
      rain: cell[1] / 10,
      mm: cell[2] / 10,
      bestMonth: cell[3],
      bestWeek: cell[4],
    });
  }
  return out;
}
