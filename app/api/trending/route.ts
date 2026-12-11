import { NextResponse } from "next/server";
import { homeBoard, popularSlugs } from "@/lib/home-data";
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
  const home = homeBoard("ko");
  const items = await trendingCities(popularSlugs(home.board));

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
      "Cache-Control": `public, s-maxage=${TRENDING_REVALIDATE}, stale-while-revalidate=${TRENDING_REVALIDATE * 2}`,
    },
  });
}
