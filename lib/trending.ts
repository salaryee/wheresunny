import { unstable_cache } from "next/cache";
import { CITY_BY_SLUG } from "./data";
import { topCityViews, viewsDbConfigured } from "./views-db";

/**
 * What the home screen's ticker shows: the destinations readers actually opened in
 * the last month — and nothing else.
 *
 * A single view is enough for a seat: the ten most-opened cities are taken by rank,
 * and every one of them prints its number, however small. A seat borrowed from a
 * popularity list would dress up a guess as a measurement, so a city with no view at
 * all simply does not appear. When nothing has been opened yet, the list is empty and
 * the ticker is not drawn at all — no empty row under the search box.
 *
 * The Neon read sits behind a 5-minute Data Cache entry: the table is asked at most
 * once per region per five minutes no matter how many page views arrive, which keeps
 * the transfer in the low megabytes a month.
 */

export const TRENDING_WINDOW_DAYS = 30;
export const TRENDING_SIZE = 10;
export const TRENDING_REVALIDATE = 300;
/** one look is already a reading; only a city nobody opened is left out */
export const TRENDING_MIN_SHOWN = 1;

export type TrendingCity = {
  slug: string;
  rank: number;
  /** views in the last 30 days — always at least TRENDING_MIN_SHOWN */
  views: number;
  showCount: boolean;
};

const readTopViews = unstable_cache(
  async (): Promise<{ slug: string; views: number }[]> => {
    if (!viewsDbConfigured()) return [];
    try {
      return await topCityViews(TRENDING_SIZE, TRENDING_WINDOW_DAYS);
    } catch {
      // a cold Neon branch, a revoked URL or a timeout must never break the home
      // screen: the section is simply absent for one cache window
      return [];
    }
  },
  ["wheresunny-trending-30d-v3"],
  { revalidate: TRENDING_REVALIDATE, tags: ["wheresunny-trending"] }
);

export async function trendingCities(size = TRENDING_SIZE): Promise<TrendingCity[]> {
  const out: TrendingCity[] = [];
  for (const row of await readTopViews()) {
    if (out.length >= size) break;
    if (!CITY_BY_SLUG.has(row.slug)) continue;
    if (row.views < TRENDING_MIN_SHOWN) continue;
    out.push({ slug: row.slug, rank: out.length + 1, views: row.views, showCount: true });
  }
  return out;
}
