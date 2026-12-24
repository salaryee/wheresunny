import krJson from "@/public/data/holidays/KR.json";
import usJson from "@/public/data/holidays/US.json";
import { CITIES } from "./data";
import { holidayChipsFromFile, kstDay, weeksOfSpan, type HolidayChip, type HolidayTable } from "./holiday-picks";
import { computeHolidayTops } from "./holiday-detail";
import { holidayTableFor } from "./holiday-table";
import type { HolidayFile } from "./holidays";
import { defaultOrigin, seriesOf } from "./origin";
import type { Lang, Series } from "./types";

/**
 * What the server hands the home's holiday sections on first render.
 *
 *  · chips — the next three real breaks (KR.json, or the default departure's
 *    country on English, US.json); the `다가오는 연휴` section's first chip row;
 *  · allChips — every real break in the next 12 months (KR: Christmas through
 *    Hangul Day, 11 breaks) — the `다가오는 연휴` accordion lists every pure one of
 *    them in calendar order (2026-12-23);
 *  · table — only the weeks the first render needs, so the home HTML stays lean:
 *    every break in the next 12 months (the `다가오는 연휴` accordion lists them all and
 *    shows each one's no.1 preview, 2026-12-23), which also covers every `연차로 만드는
 *    황금연휴` week the 1·2·3-day budgets can open (the full list is collapsed by default,
 *    so a row's week must already be in the seed for the first tap to show cities at once).
 *    Any other week (another country the reader's geo resolves to) fetches the full table
 *    for the same language from /api/holiday-picks?lang= (CDN-cached) the first time it
 *    needs a week that is missing;
 *  · origin — the default departure's 52-week series, so the first screen already
 *    prints the feels-like delta; another departure is fetched from /api/series/:slug.
 *  · tops (v10.1) — the no.1 preview city of every line of every break from the default
 *    departure, computed by `computeHolidayTops` with the SAME calculation as the
 *    holiday detail page (239 cities, span mean, flight-share penalty). Key:
 *    `${chip.key}|${line.leaveDays}` — the `?leave=` the line's link opens on the
 *    detail page, so the home's `1위` and the detail page's no.1 always agree.
 */
export type HolidaySeed = {
  chips: HolidayChip[];
  allChips: HolidayChip[];
  table: HolidayTable;
  /** v10.1: `${chip.key}|${leaveDays}` → no.1 city slug from the default departure */
  tops: Record<string, string>;
  origin: { slug: string; series: Series };
  /** v10.4: the server's KST calendar day (YYYY-MM-DD) — the one date the `임박` tag
   *  reads on both the server and the browser, so hydration can never disagree */
  todayKst: string;
};

export function holidaySeed(lang: Lang, now: Date = new Date()): HolidaySeed {
  const slug = defaultOrigin(lang);
  const originCity = CITIES.find((c) => c.slug === slug)!;
  const file = (lang === "ko" ? krJson : usJson) as unknown as HolidayFile;
  const allChips = holidayChipsFromFile(file, lang, now);
  const chips = allChips.slice(0, 3);
  // every break week, plus every week a multi-week option touches (v10: a 5–9 day
  // bridge averages the weeks it spans, so the unified card previews need both)
  const weeks = new Set<number>(allChips.map((c) => c.week));
  for (const chip of allChips) {
    for (const opt of chip.options ?? []) {
      for (const w of weeksOfSpan(opt.start, opt.end)) weeks.add(w);
    }
  }
  const table = holidayTableFor([...weeks], lang);
  const tops = computeHolidayTops(allChips, slug, lang);
  return { chips, allChips, table, tops, origin: { slug, series: seriesOf(originCity) }, todayKst: kstDay(now) };
}
