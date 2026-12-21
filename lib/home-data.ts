import { CITIES } from "./data";
import { monthOutlook, nextMonth, type MonthOutlook } from "./signal";
import { clearestWeekInMonth, popularPool } from "./region-board";
import { placeOf } from "./labels";
import { timingOf, type CityTiming } from "./timing";
import type { City, Lang } from "./types";
import type { CityIndexEntry, ReverseMonth, TimingCard, TimingTab, TimingWindow } from "./home-types";

/**
 * Everything the revamped home screen needs, computed once on the server from the
 * same 52 weekly cells the city screen draws: the regional timing feed, the reverse
 * "which month, where?" board, and the preloaded city index search filters against.
 *
 * Nothing here is estimated and no number is recomputed in the browser, so a card and
 * the city page it opens can never disagree.
 */

/**
 * The feed's five tabs, in the order the brief sets. `인기 목적지` is the whole shortlist;
 * each region tab is the same pool narrowed, so a card is always a place people book.
 */
const TABS: { id: string; ko: string; en: string; regions: string[] | null }[] = [
  { id: "popular", ko: "인기 목적지", en: "Popular", regions: null },
  { id: "seasia", ko: "동남아", en: "Southeast Asia", regions: ["southeast-asia"] },
  { id: "eastasia", ko: "일본·중화권", en: "East Asia", regions: ["east-asia"] },
  { id: "europe", ko: "유럽", en: "Europe", regions: ["europe"] },
  { id: "americas", ko: "미주·대양주", en: "Americas & Oceania", regions: ["north-america", "latin-america", "caribbean", "oceania"] },
];

/** six cards per tab: two rows at `lg:grid-cols-3`, and a scroll a phone can finish */
const TAKE = 6;
/** the reverse board carries up to 24 places a month; the client reveals them 6 → 12 → 24 */
const REVERSE_TAKE = 24;

const r1 = (n: number) => Math.round(n * 10) / 10;

function wireWindow(w: TimingWindow): TimingWindow {
  return { ...w, rain: r1(w.rain), mm: r1(w.mm), hi: r1(w.hi), lo: r1(w.lo), minRain: r1(w.minRain), maxRain: r1(w.maxRain) };
}

function cardOf(city: City, t: CityTiming, lang: Lang): TimingCard {
  const { name, country } = placeOf(city, lang);
  return {
    slug: city.slug,
    name,
    country,
    cc: city.cc,
    months: t.months.map((m) => ({ ...m, rain: r1(m.rain), mm: r1(m.mm), hi: r1(m.hi), lo: r1(m.lo) })),
    dry: wireWindow(t.dry),
    wet: wireWindow(t.wet),
    minRain: r1(t.minRain),
    maxRain: r1(t.maxRain),
    even: t.even,
    // the card opens the first week of the run it just recommended, so the week the
    // city screen lands on is the same week the label names
    week: t.dry.a,
  };
}

export function timingFeed(lang: Lang): TimingTab[] {
  const pool = popularPool();
  return TABS.map((tab) => {
    const chosen = (tab.regions ? pool.filter((e) => tab.regions!.includes(e.city.region)) : pool)
      .sort((a, b) => b.score - a.score || a.order - b.order)
      .slice(0, TAKE);
    return {
      id: tab.id,
      label: lang === "ko" ? tab.ko : tab.en,
      cards: chosen.map(({ city }) => cardOf(city, timingOf(city), lang)),
    };
  });
}

/**
 * How good a place is *this* month, on the three things a "where should I go in
 * {month}" answer is made of:
 *
 *  · comfort — the month's weather-fit score (0–100), the same number the city page
 *    prints, worth up to 45 points. Rainy days alone are not enough: a dry month that
 *    is 39°C is not a month a traveller wants.
 *  · seasonal contrast — the weekly rainy days this month gives up against the city's
 *    own wettest week of the year, up to three days, 20 points. This is what separates
 *    "it happens to be dry here" from "this is *the* month to go": a desert that is dry
 *    in all twelve months scores nothing here, while the Andaman coast in January, its
 *    monsoon five rainy days a week behind it, earns the whole 20.
 *  · fame — the popular pool's booking weight (1.6–3.05), 25 points across its span, so
 *    a name travellers recognise wins a near-tie against a name they do not.
 *
 * A month whose daytime high is above 34°C or below 12°C loses 20 points: however
 * little it rains, it is pushed behind the months a traveller can actually use.
 */
const REVERSE_WEIGHT = { comfort: 45, contrast: 20, contrastSpan: 3, fame: 25, extreme: 20 };
const FAME_FLOOR = 1.6;
const FAME_SPAN = 1.45;

/** one city, with the twelve months resolved once instead of once per month */
type Candidate = { city: City; fame: number; wettest: number; months: (MonthOutlook | null)[] };

function monthScore(o: MonthOutlook, c: Candidate): number {
  const contrast = Math.min(REVERSE_WEIGHT.contrastSpan, Math.max(0, c.wettest - o.rain));
  const s =
    (REVERSE_WEIGHT.comfort * o.score) / 100 +
    (REVERSE_WEIGHT.fame * (c.fame - FAME_FLOOR)) / FAME_SPAN +
    (REVERSE_WEIGHT.contrast * contrast) / REVERSE_WEIGHT.contrastSpan;
  return o.tmax > 34 || o.tmax < 12 ? s - REVERSE_WEIGHT.extreme : s;
}

/**
 * "The dates are set — where is it dry?" Every destination in the pool, every month,
 * ranked by the score above, so each month surfaces the places that are clear *then*
 * rather than the same handful of all-year deserts.
 */
export function reverseBoard(lang: Lang): ReverseMonth[] {
  const candidates: Candidate[] = popularPool().map(({ city, score }) => ({
    city,
    fame: score,
    wettest: Math.max(...city.weeks.map((w) => w.rain)),
    months: Array.from({ length: 12 }, (_, m) => monthOutlook(city, m)),
  }));

  return Array.from({ length: 12 }, (_, m) => {
    const rows = candidates
      .flatMap((c) => {
        const o = c.months[m];
        return o ? [{ c, o, rank: monthScore(o, c) }] : [];
      })
      .sort((a, b) => b.rank - a.rank || b.o.score - a.o.score || a.o.rain - b.o.rain)
      .slice(0, REVERSE_TAKE)
      .map(({ c, o }) => {
        const { name, country } = placeOf(c.city, lang);
        return {
          slug: c.city.slug,
          name,
          country,
          cc: c.city.cc,
          rain: r1(o.rain),
          hi: Math.round(o.tmax),
          comfort: Math.round(o.score),
          week: clearestWeekInMonth(c.city, m),
        };
      });
    return { m, rows };
  });
}

export function homeData(lang: Lang) {
  return {
    /** next month in Korea — where the reverse board starts */
    month: nextMonth(),
    tabs: timingFeed(lang),
    reverse: reverseBoard(lang),
  };
}

/** the preloaded search index: identity, the `최적기` week pair, and a fame tie-break */
export function cityIndex(): CityIndexEntry[] {
  return CITIES.map((c) => ({
    slug: c.slug,
    en: c.en,
    ko: c.ko,
    cEn: c.countryEn,
    cKo: c.countryKo,
    cc: c.cc,
    region: c.region,
    lat: c.lat,
    best: c.best[0][2],
    dryA: timingOf(c).dry.a,
    dryB: timingOf(c).dry.b,
  }));
}
