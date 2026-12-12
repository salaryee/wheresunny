import { CITIES } from "./data";
import { nextMonth } from "./signal";
import { gradeRank } from "./comfort";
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
/** the reverse board answers with nine places — three rows of three on a desktop */
const REVERSE_TAKE = 9;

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
 * "The dates are set — where is it dry?" For each month, the shortlist ranked by the
 * same two-axis grade the rest of the site uses, then by rainy days. A month that is
 * freezing is not a "dry" answer, so it drops out instead of topping the list with
 * Moscow in January.
 */
export function reverseBoard(lang: Lang): ReverseMonth[] {
  const pool = popularPool();
  return Array.from({ length: 12 }, (_, m) => {
    const rows = pool
      .map(({ city }) => ({ city, cell: timingOf(city).months[m] }))
      .filter(({ cell }) => cell.hi >= 5)
      .sort(
        (a, b) =>
          gradeRank(b.cell.rain, b.cell.mm, b.cell.hi) - gradeRank(a.cell.rain, a.cell.mm, a.cell.hi) ||
          a.cell.rain - b.cell.rain ||
          a.cell.mm - b.cell.mm
      )
      .slice(0, REVERSE_TAKE)
      .map(({ city, cell }) => {
        const { name, country } = placeOf(city, lang);
        return {
          slug: city.slug,
          name,
          country,
          cc: city.cc,
          rain: r1(cell.rain),
          hi: Math.round(cell.hi),
          week: clearestWeekInMonth(city, m),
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
    lat: c.lat,
    best: c.best[0][2],
    dryA: timingOf(c).dry.a,
    dryB: timingOf(c).dry.b,
  }));
}
