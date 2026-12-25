/**
 * The wire shape of the home screen: what the server computes once per revalidation
 * and the browser draws. Kept apart from the modules that read `data/weekly.json`, so
 * a client component can `import type` from here without pulling the dataset in.
 */

/** one month of a city, averaged over the weeks that start in it */
export type MonthCell = {
  /** 0–11 */
  m: number;
  /** rainy days in a 7-day week */
  rain: number;
  /** rain total of a week (mm) — used for grading, never printed on the home screen */
  mm: number;
  /** daytime high, °C */
  hi: number;
  /** night low, °C */
  lo: number;
  /** 0 dry · 1 middling · 2 wet, from the two-axis grade (days × mm) */
  tone: 0 | 1 | 2;
};

/** a run of consecutive weeks, e.g. the driest 4–14 weeks of the year */
export type TimingWindow = {
  /** first week, 1–52 */
  a: number;
  /** last week, 1–52 (may be before `a` when the run crosses New Year) */
  b: number;
  /** weeks in the run */
  len: number;
  /** mean rainy days per week over the run */
  rain: number;
  /** mean rain per week (mm) */
  mm: number;
  /** mean daytime high over the run */
  hi: number;
  /** mean night low over the run */
  lo: number;
  /** the quietest and wettest single week inside the run */
  minRain: number;
  maxRain: number;
};

export type TimingCard = {
  slug: string;
  /** the city, as this page's language says it */
  name: string;
  /** the country or region qualifier, already resolved (도시국가 · 미국령 · SAR …) */
  country: string;
  cc: string;
  months: MonthCell[];
  dry: TimingWindow;
  wet: TimingWindow;
  /** weekly rainy days stay within this band all year */
  minRain: number;
  maxRain: number;
  /** true: `우기 주의` would be a lie — rain barely changes across the year */
  even: boolean;
  /** the clearest week inside the driest run — the week the card opens */
  week: number;
};

export type TimingTab = {
  id: string;
  label: string;
  cards: TimingCard[];
};

export type ReverseRow = {
  slug: string;
  name: string;
  country: string;
  cc: string;
  /** rainy days per week in this month */
  rain: number;
  /** daytime high in this month */
  hi: number;
  /** the month's weather-fit score, 0–100 — printed beside the rain figure */
  comfort: number;
  /** the clearest week of this month — where the row opens */
  week: number;
};

export type ReverseMonth = {
  /** 0–11 */
  m: number;
  rows: ReverseRow[];
};

/**
 * One city's 12-month averages for the hero's `1초 판정` card (v6, 2026-12-23).
 *
 * Every figure is the same NASA POWER weekly average the rest of the site draws
 * (`monthOutlook`): rainy days per week, daytime high and the clearest week of the
 * month. Packed into two integers per month by `packVerdictMonth` (lib/hero-verdict.ts) so
 * all 239 cities ride in the prerendered page without bloating the HTML.
 */
export type VerdictFact = {
  /** 0–11: the clearest month (fewest rainy days → least rain → highest comfort, 5–35.5°C guard) */
  best: number;
  /** clearest week of the best month — where `대신 {M}월 추천 →` opens */
  bestWeek: number;
  /** weekly rainy days ×10 in the best month (printed as `(비 1.3일)`) */
  bestRain10: number;
  /** 12 months × [rainHi, weekCls] — see lib/hero-verdict.ts */
  m: number[];
};

/** the search index entry, small enough to preload whole */
export type CityIndexEntry = {
  slug: string;
  en: string;
  ko: string;
  cEn: string;
  cKo: string;
  cc: string;
  /** one of REGIONS — the holiday card reads it to pick a departure's short-haul set */
  region: string;
  lat: number;
  /** longitude — the recommendation's access score measures great-circle km from the departure */
  lon: number;
  best: number;
  /** first and last week of the driest run, for the `최적기` badge */
  dryA: number;
  dryB: number;
  /**
   * v10.6 (2026-12-25): how well known the place is as a leisure booking, per
   * language (lib/fame.ts — 3.0 icon · 2.3 well known · 1.6 secondary · 1.0 niche).
   * The shared search ranker (lib/search-cities.ts) sorts inside a match tier by
   * this before the weather score, so `프` puts Paris ahead of the rest of France.
   */
  fameKo: number;
  fameEn: number;
};
