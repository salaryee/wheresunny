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
 * The four weeks the default reader sees are drawn here, from the same table the
 * browser recomputes with when the departure or the holiday changes:
 *  · chips — the Korean home's three fixed holidays (KR.json) or, for English, the
 *    next three days off in the default departure's country (US.json);
 *  · table — only the weeks those chips name, so the home HTML stays lean; any other
 *    country the reader's geo resolves to fetches the full table from
 *    /api/holiday-picks (CDN-cached) the first time it needs a week that is missing;
 *  · origin — the default departure's 52-week series, so the first screen already
 *    prints the feels-like delta; another departure is fetched from /api/series/:slug.
 */
export type HolidaySeed = {
  chips: HolidayChip[];
  table: HolidayTable;
  origin: { slug: string; series: Series };
};

export function holidaySeed(lang: Lang, now: Date = new Date()): HolidaySeed {
  const slug = defaultOrigin(lang);
  const originCity = CITIES.find((c) => c.slug === slug)!;
  const file = (lang === "ko" ? krJson : usJson) as unknown as HolidayFile;
  const chips = holidayChipsFromFile(file, lang, now);
  const table = holidayTableFor(chips.map((c) => c.week));
  return { chips, table, origin: { slug, series: seriesOf(originCity) } };
}
