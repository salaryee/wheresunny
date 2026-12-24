import { CITIES } from "./data";
import { gradeOf, type Tone } from "./comfort";
import { monthOutlook } from "./signal";
import { clearestWeekInMonth, fameOf } from "./region-board";
import { timingOf } from "./timing";
import { shortCityName } from "./v3";
import type { Lang } from "./types";

/**
 * The compact explorer index for /destinations: one row per city with the 12 monthly
 * verdicts already computed from the same weekly cells every other screen draws.
 *
 * It is built on the server and handed to the client page, so the explorer can sort
 * and filter 246 cities without shipping the 2.7 MB weekly dataset — about 60 KB of
 * grades, rainy days, highs and clearest weeks.
 */

export type ExploreMonth = {
  /** the month's sky grade; "cold" when the daytime high stays under 5°C */
  tone: Tone | "cold";
  /** rainy days in a 7-day week, averaged over the month */
  rain: number;
  /** rain total of a week (mm), averaged over the month */
  mm: number;
  /** daytime high of the month */
  hi: number;
  /** the clearest week inside that month — where a card links in month mode */
  week: number;
};

export type ExploreItem = {
  slug: string;
  en: string;
  ko: string;
  cEn: string;
  cKo: string;
  /** ISO 3166-1 alpha-2 of the city's country, for the flag next to the country name */
  cc: string;
  region: string;
  /** the city's clearest run of weeks of the year, 1–52 */
  bestStart: number;
  bestEnd: number;
  bestTone: Tone | "cold";
  /**
   * whether any of the year's twelve bars is green (`tone === 0` on the home card's
   * scale). A year with none (London, Paris) has no "sunniest" month to point at, so
   * the row's badge names the one thing the bars do say — that it rains least then.
   */
  hasSunnyMonth: boolean;
  /** the best run in numbers: rainy days a week, and its mean high / low */
  rain: number;
  hi: number;
  lo: number;
  /** the city's fame tier in this language's 4-tier table (lib/fame.ts; 0 outside it) */
  fame: number;
  /** index 0 = January */
  months: ExploreMonth[];
};

export function exploreItems(lang: Lang = "ko"): ExploreItem[] {
  return CITIES.map((city) => {
    const months: ExploreMonth[] = Array.from({ length: 12 }, (_, m) => {
      const o = monthOutlook(city, m);
      if (!o) return { tone: "mixed" as Tone, rain: 0, mm: 0, hi: 0, week: 1 };
      const tone: Tone | "cold" = o.tmax <= 5 ? "cold" : gradeOf(o.rain, o.mm, o.tmax).tone;
      return {
        tone,
        rain: Math.round(o.rain * 10) / 10,
        mm: Math.round(o.mm),
        hi: Math.round(o.tmax),
        week: clearestWeekInMonth(city, m),
      };
    });

    // the badge and the card's rain/temperature figures name the same run, and the
    // badge's green/slate branch is the home card's own test on the same cells
    const timing = timingOf(city);
    const dry = timing.dry;
    return {
      slug: city.slug,
      en: shortCityName(city.en, city.countryEn, "en"),
      ko: shortCityName(city.ko, city.countryKo, "ko"),
      cEn: city.countryEn,
      cKo: city.countryKo,
      cc: city.cc,
      region: city.region,
      bestStart: dry.a,
      bestEnd: dry.b,
      bestTone: dry.hi <= 5 ? "cold" : gradeOf(dry.rain, dry.mm, dry.hi).tone,
      hasSunnyMonth: timing.months.some((m) => m.tone === 0),
      rain: Math.round(dry.rain * 10) / 10,
      hi: Math.round(dry.hi),
      lo: Math.round(dry.lo),
      fame: fameOf(city.slug, lang),
      months,
    };
  });
}
