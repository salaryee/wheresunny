import { unstable_cache } from "next/cache";
import { CITY_BY_SLUG } from "./data";
import { topCityViews, viewsDbConfigured } from "./views-db";

/**
 * What the home screen's ticker shows: the destinations readers actually opened in
 * the last month — and nothing else.
 *
 * A city earns its seat with ten views or more. Below that the line has no honest
 * number to print, and a seat borrowed from a popularity list would dress up a guess
 * as a measurement, so a quiet city simply does not appear. When no city reaches ten,
 * the list is empty and the ticker is not drawn at all — no empty row under the
 * search box.
 *
 * The Neon read sits behind a 5-minute Data Cache entry: the table is asked at most
 * once per region per five minutes no matter how many page views arrive, which keeps
 * the transfer in the low megabytes a month.
 */

export const TRENDING_WINDOW_DAYS = 30;
export const TRENDING_SIZE = 10;
export const TRENDING_REVALIDATE = 300;
/** below this the count reads as a lonely street rather than a trend, so the city is left out */
export const TRENDING_MIN_SHOWN = 10;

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
