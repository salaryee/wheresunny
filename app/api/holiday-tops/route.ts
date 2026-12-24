import { NextResponse } from "next/server";
import { CITIES } from "@/lib/data";
import { computeHolidayTops, holidayChipsOf } from "@/lib/holiday-detail";
import { defaultOrigin } from "@/lib/origin";

export const runtime = "nodejs";

/**
 * v10.1 (2026-12-24) 홈 연휴 카드 1위 미리보기 — every break's no.1 city per line from
 * one departure city, computed by the same `computeHolidayPicks` the holiday detail
 * page uses (239 cities, span mean, flight-share penalty).
 *
 *   /api/holiday-tops?lang=ko&from=seoul
 *
 * The home already carries the default departure's tops in its server seed; this route
 * answers only when the reader's departure is another city (the IP city from /api/geo
 * or a pick in the origin sheet), so the home's `1위` keeps matching the detail page it
 * links to. Key: `${chip.key}|${leaveDays}` → slug.
 */
export function GET(request: Request) {
  const url = new URL(request.url);
  const lang = url.searchParams.get("lang") === "en" ? "en" : "ko";
  const fromRaw = url.searchParams.get("from") ?? "";
  const from = CITIES.some((c) => c.slug === fromRaw) ? fromRaw : defaultOrigin(lang);
  const tops = computeHolidayTops(holidayChipsOf(lang), from, lang);

  return NextResponse.json(
    { ok: true, lang, from, tops },
    { headers: { "cache-control": "public, max-age=600, s-maxage=86400, stale-while-revalidate=604800" } }
  );
}
