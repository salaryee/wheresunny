import { NextResponse } from "next/server";
import { CITIES } from "@/lib/data";
import {
  computeHolidayPicks,
  holidayChipOf,
  pickOptionOf,
} from "@/lib/holiday-detail";
import { defaultOrigin } from "@/lib/origin";

export const runtime = "nodejs";

/**
 * v10 연휴 상세 — the picks for one break option from one departure city, computed on
 * the server over the whole 239-city dataset (lib/holiday-detail.ts).
 *
 *   /api/holiday-detail?key=holiday-2027-02-06&leave=3&from=seoul&lang=ko
 *
 * Called when the reader switches the leave option or the departure country/city on
 * the holiday detail page. The page itself already renders the first option from the
 * server, so the first paint never waits for this request.
 */
const KEY_RE = /^holiday-\d{4}-\d{2}-\d{2}$/;

export function GET(request: Request) {
  const url = new URL(request.url);
  const lang = url.searchParams.get("lang") === "en" ? "en" : "ko";
  const key = url.searchParams.get("key") ?? "";
  if (!KEY_RE.test(key)) {
    return NextResponse.json({ ok: false, error: "bad_key" }, { status: 400 });
  }
  const chip = holidayChipOf(key, lang);
  if (!chip) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });

  const options = chip.options ?? [];
  const optKey = url.searchParams.get("opt");
  const leaveRaw = url.searchParams.get("leave");
  const leaveDays = leaveRaw !== null && /^\d+$/.test(leaveRaw) ? Number(leaveRaw) : null;
  const option = pickOptionOf(options, { optKey, leaveDays });
  if (!option) return NextResponse.json({ ok: false, error: "no_option" }, { status: 404 });

  const fromRaw = url.searchParams.get("from") ?? "";
  const from = CITIES.some((c) => c.slug === fromRaw) ? fromRaw : defaultOrigin(lang);
  const picks = computeHolidayPicks(chip, option, from, lang, 20);

  return NextResponse.json(
    {
      ok: true,
      key,
      lang,
      from,
      option: {
        key: option.key,
        leaveDays: option.leaveDays,
        days: option.days,
        start: option.start,
        end: option.end,
        span: option.span,
        pill: option.pill,
      },
      picks,
    },
    { headers: { "cache-control": "public, max-age=600, s-maxage=86400, stale-while-revalidate=604800" } }
  );
}
