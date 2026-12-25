import { unstable_cache } from "next/cache";
import { CITY_BY_SLUG } from "./data";
import { topCityViews, viewsDbConfigured } from "./views-db";

/**
 * What the home screen's ticker shows: the destinations readers actually opened this
 * week — and nothing else.
 *
 * Seven days, not thirty: the row is the live picture of where readers are going right
 * now, and a month of views buries today's under a fortnight of old ones. The count that
 * sits beside each city is therefore a weekly one, and a city that was read a fortnight
 * ago has left the row.
 *
 * A single view is enough for a seat: the ten most-opened cities are taken by rank.
 * A seat borrowed from a popularity list would dress up a guess as a measurement, so
 * a city with no view at all simply does not appear. When nothing has been opened yet,
 * the list is empty and the ticker is not drawn at all — no empty row under the search
 * box.
 *
 * v10.6 (2026-12-25) — a count is only printed once it reads like a count:
 * `showCount` is true from TRENDING_MIN_COUNT_SHOWN (10) views up (`1 🇹🇭 방콕 · 15명 확인`).
 * Below ten the seat is kept (the city really was opened) but the row says
 * `· 맑은 시기 보기` (EN `· See best time`) instead of `· 3명 확인` — a single-digit
 * figure reads like a mistake rather than a count. The view number still rides on the
 * item for the click event. TRENDING_MIN_SHOWN stays 1: it is the seat's condition,
 * not the count's.
 *
 * The Neon read sits behind a 5-minute Data Cache entry: the table is asked at most
 * once per region per five minutes no matter how many page views arrive, which keeps
 * the transfer in the low megabytes a month.
 *
 * A failed read is never cached. If the table cannot be asked — a cold Neon branch, a
 * revoked URL, a timeout, or a build step that has no connection string — the read
 * throws, nothing is stored, and the caller goes on with an empty list. The difference
 * matters: a cached empty list means "nobody opened a city this week" and would keep
 * the ticker off the screen for a full cache window (and, on a prerendered page, far
 * longer than that), while a thrown read simply means "ask again next time".
 */

export const TRENDING_WINDOW_DAYS = 7;
export const TRENDING_SIZE = 10;
export const TRENDING_REVALIDATE = 300;
/** one look is already a reading; only a city nobody opened is left out */
export const TRENDING_MIN_SHOWN = 1;
/** v10.6: below this many weekly views the ticker keeps the seat but hides the figure */
export const TRENDING_MIN_COUNT_SHOWN = 10;

export type TrendingCity = {
  slug: string;
  rank: number;
  /** views in the last seven days — always at least TRENDING_MIN_SHOWN */
  views: number;
  showCount: boolean;
};

const readTopViews = unstable_cache(
  // no try/catch inside: a throw leaves the Data Cache untouched, an empty array would
  // be stored as an answer. v5 discards the entries earlier builds wrote as [] (the
  // reason the home screen shipped without its ticker) and the 30-day window's entries,
  // which would otherwise keep last month's ranking in front of the weekly one.
  async (): Promise<{ slug: string; views: number }[]> => {
    if (!viewsDbConfigured()) throw new Error("DB_NOT_CONFIGURED");
    return await topCityViews(TRENDING_SIZE, TRENDING_WINDOW_DAYS);
  },
  ["wheresunny-trending-7d-v5"],
  { revalidate: TRENDING_REVALIDATE, tags: ["wheresunny-trending"] }
);

export async function trendingCities(size = TRENDING_SIZE): Promise<TrendingCity[]> {
  let rows: { slug: string; views: number }[];
  try {
    rows = await readTopViews();
  } catch {
    // the home screen never breaks over the ticker; the client asks /api/trending
    // once by itself when the render arrived without a list (components/HomeClient)
    return [];
  }
  const out: TrendingCity[] = [];
  for (const row of rows) {
    if (out.length >= size) break;
    if (!CITY_BY_SLUG.has(row.slug)) continue;
    if (row.views < TRENDING_MIN_SHOWN) continue;
    out.push({
      slug: row.slug,
      rank: out.length + 1,
      views: row.views,
      showCount: row.views >= TRENDING_MIN_COUNT_SHOWN,
    });
  }
  return out;
}
