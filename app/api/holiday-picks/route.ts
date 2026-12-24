import { NextResponse } from "next/server";
import { holidayTable } from "@/lib/holiday-table";

export const runtime = "nodejs";

/**
 * The compact weekly candidate table behind the home holiday card: 52 weeks × ten
 * regions × the three clearest cities each, plus the whole-dataset safety bucket
 * (lib/holiday-table.ts).
 *
 * The table is per language — the Korean home ranks the well-known-outbound pool
 * (`popularPool(2.3)`) and the English home the 52 Tier 1 cities — so the card asks
 * for its own language: `/api/holiday-picks?lang=en` or `?lang=ko` (missing → ko).
 *
 * The home ships only the weeks its first render needs; the browser asks for this
 * once when the reader's own country points at other holiday weeks (the English
 * home's default country is the US, so a British or Australian reader needs this).
 * The table changes only when the weekly dataset is rebuilt, so the CDN may keep it.
 */
export function GET(request: Request) {
  const lang = new URL(request.url).searchParams.get("lang") === "en" ? "en" : "ko";
  return NextResponse.json(
    { lang, table: holidayTable(lang) },
    { headers: { "cache-control": "public, max-age=3600, s-maxage=604800, stale-while-revalidate=2592000" } }
  );
}
