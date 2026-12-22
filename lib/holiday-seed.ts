import krJson from "@/public/data/holidays/KR.json";
import usJson from "@/public/data/holidays/US.json";
import { CITIES } from "./data";
import { holidayChipsFromFile, type HolidayChip, type HolidayTable } from "./holiday-picks";
import { holidayTableFor } from "./holiday-table";
import type { HolidayFile } from "./holidays";
import { defaultOrigin, seriesOf } from "./origin";
import type { Lang, Series } from "./types";

/**
 * What the server hands the home's holiday card on first render.
 *
 *  · chips — the next three real breaks (KR.json, or the default departure's
 *    country on English, US.json); the card's first chip row;
 *  · allChips — every real break in the next 12 months (KR: Christmas through
 *    Hangul Day, 11 breaks) — the `전체 연휴` bottom sheet lists them all;
 *  · table — only the weeks the first three chips name, so the home HTML stays
 *    lean; any other week (a sheet pick, or another country the reader's geo
 *    resolves to) fetches the full table for the same language from
 *    /api/holiday-picks?lang= (CDN-cached) the first time it needs a week that is missing;
 *  · origin — the default departure's 52-week series, so the first screen already
 *    prints the feels-like delta; another departure is fetched from /api/series/:slug.
 */
export type HolidaySeed = {
  chips: HolidayChip[];
  allChips: HolidayChip[];
  table: HolidayTable;
  origin: { slug: string; series: Series };
};

export function holidaySeed(lang: Lang, now: Date = new Date()): HolidaySeed {
  const slug = defaultOrigin(lang);
  const originCity = CITIES.find((c) => c.slug === slug)!;
  const file = (lang === "ko" ? krJson : usJson) as unknown as HolidayFile;
  const allChips = holidayChipsFromFile(file, lang, now);
  const chips = allChips.slice(0, 3);
  const table = holidayTableFor(chips.map((c) => c.week), lang);
  return { chips, allChips, table, origin: { slug, series: seriesOf(originCity) } };
}
