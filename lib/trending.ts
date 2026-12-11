import { unstable_cache } from "next/cache";
import { CITY_BY_SLUG } from "./data";
import { topCityViews, viewsDbConfigured } from "./views-db";

/**
 * What the home screen's ticker shows: the ten destinations the last month of
 * readers actually opened, ranked by views, and — when the table cannot fill ten —
 * the month's own popular list takes the remaining seats. A seat taken by the
 * popular list carries no number, because there is no number behind it.
 *
 * The Neon read sits behind a 5-minute Data Cache entry: the table is asked at most
 * once per region per five minutes no matter how many page views arrive, which keeps
 * the transfer in the low megabytes a month.
 */

export const TRENDING_WINDOW_DAYS = 30;
export const TRENDING_SIZE = 10;
export const TRENDING_REVALIDATE = 300;
/** below this a count reads as a lonely street rather than a trend, so it is not shown */
export const TRENDING_MIN_SHOWN = 10;

export type TrendingCity = {
  slug: string;
  rank: number;
  /** 30-day views; 0 for a city seated from the popular list */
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
      // screen: the ticker falls back to the popular list for one cache window
      return [];
    }
  },
  ["wheresunny-trending-30d-v2"],
  { revalidate: TRENDING_REVALIDATE, tags: ["wheresunny-trending"] }
);

export async function trendingCities(popularSlugs: string[], size = TRENDING_SIZE): Promise<TrendingCity[]> {
  const seen = new Set<string>();
  const seats: { slug: string; views: number }[] = [];

  for (const row of await readTopViews()) {
    if (seats.length >= size) break;
    if (!CITY_BY_SLUG.has(row.slug) || seen.has(row.slug) || row.views <= 0) continue;
    seen.add(row.slug);
    seats.push(row);
  }
  for (const slug of popularSlugs) {
    if (seats.length >= size) break;
    if (!CITY_BY_SLUG.has(slug) || seen.has(slug)) continue;
    seen.add(slug);
    seats.push({ slug, views: 0 });
  }

  return seats.map((s, i) => ({
    slug: s.slug,
    rank: i + 1,
    views: s.views,
    showCount: s.views >= TRENDING_MIN_SHOWN,
  }));
}
