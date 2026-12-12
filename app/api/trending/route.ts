import { NextResponse } from "next/server";
import { trendingCities, TRENDING_REVALIDATE, TRENDING_WINDOW_DAYS } from "@/lib/trending";
import { CITY_BY_SLUG } from "@/lib/data";

export const runtime = "nodejs";
// the Data Cache holds the Neon read for five minutes; the response itself is never
// frozen at build time, so a fresh deployment starts counting immediately
export const dynamic = "force-dynamic";

/**
 * GET /api/trending — the ticker's data as JSON, for anything that wants to read it
 * without the page. The CDN holds the answer for five minutes and serves the stale
 * copy while it refreshes, so Neon sees one query per five minutes per region.
 */
export async function GET() {
  const items = await trendingCities();

  const body = {
    ok: true,
    windowDays: TRENDING_WINDOW_DAYS,
    revalidateSeconds: TRENDING_REVALIDATE,
    generatedAt: new Date().toISOString(),
    items: items.map((i) => {
      const c = CITY_BY_SLUG.get(i.slug);
      return {
        rank: i.rank,
        slug: i.slug,
        views: i.views,
        showCount: i.showCount,
        ko: c?.ko ?? i.slug,
        en: c?.en ?? i.slug,
        countryKo: c?.countryKo ?? "",
        countryEn: c?.countryEn ?? "",
        cc: c?.cc ?? "",
      };
    }),
  };

  return NextResponse.json(body, {
    headers: {
      // same value as next.config.mjs; the CDN, not the browser, is what holds it
      "Cache-Control": `public, max-age=${TRENDING_REVALIDATE}, s-maxage=${TRENDING_REVALIDATE}, stale-while-revalidate=${TRENDING_REVALIDATE * 2}`,
    },
  });
}
