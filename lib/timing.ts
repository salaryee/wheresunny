import type { City } from "./types";
import { monthIndex } from "./format";
import { toneOf } from "./comfort";
import type { MonthCell, TimingWindow } from "./home-types";
import { TIMING_YEAR } from "./timing-words";

/**
 * The home screen's "when is it dry?" reading of one city, built from the same 52
 * weekly cells every other screen draws.
 *
 * The brief's rules, applied literally:
 *  · a recommended run is 4–14 *consecutive calendar weeks* (w1…w52, New Year may be
 *    crossed), chosen by the lowest mean rainy days — never normalised into four weeks
 *    per month, so a `?w=` link and the week label on the city screen always name the
 *    same seven days;
 *  · the rainy-season run is the same shape with the highest mean;
 *  · a month is graded on both axes (`toneOf`: days × mm), so a Singapore month of
 *    three downpours is not painted as calm just because it rained on few days;
 *  · a city whose weekly rainy days never move more than 1.5 across the year has no
 *    rainy season to warn about — it says so instead.
 *
 * Everything here is server-side and memoised: one pass per city, reused by the feed,
 * the reverse board and the `최적기` badge in search.
 */

/** a run is at least a month and at most a two-week trip plus a shoulder */
export const RUN_MIN = 4;
export const RUN_MAX = 14;
/** a year this flat has no wet season to point at (weekly rainy days, max − min) */
export const EVEN_SPREAD = 1.5;
/** below this the run is a frozen one, not a dry one */
const COLD_HI = 5;

export type CityTiming = {
  months: MonthCell[];
  dry: TimingWindow;
  wet: TimingWindow;
  minRain: number;
  maxRain: number;
  even: boolean;
};

/**
 * The sparkline's three levels, 0 dry · 1 middling · 2 wet.
 *
 * The brief's day cuts decide two of them; the site's two-axis grade overrides a month
 * that only looks quiet by count, because a week of 1.4 rainy days that brings 50 mm is
 * a downpour month (Singapore in November), not a green one. That is the whole reason
 * `mm` is kept in the cell: it grades, it is never printed on the home screen.
 */
export function barTone(rain: number, mm: number): 0 | 1 | 2 {
  if (toneOf(rain, mm) === "wet" || rain >= 3 || mm >= 50) return 2;
  if (rain <= 1.5 && mm <= 25) return 0;
  return 1;
}

function runAt(city: City, a: number, len: number): TimingWindow {
  let rain = 0;
  let mm = 0;
  let hi = 0;
  let lo = 0;
  let minRain = Infinity;
  let maxRain = -Infinity;
  for (let i = 0; i < len; i++) {
    const k = city.weeks[(a - 1 + i) % 52];
    rain += k.rain;
    mm += k.mm;
    hi += k.tmax;
    lo += k.tmin;
    if (k.rain < minRain) minRain = k.rain;
    if (k.rain > maxRain) maxRain = k.rain;
  }
  return {
    a,
    b: ((a - 1 + len - 1) % 52) + 1,
    len,
    rain: rain / len,
    mm: mm / len,
    hi: hi / len,
    lo: lo / len,
    minRain,
    maxRain,
  };
}

/** hundredths of a rainy day and whole millimetres, so two runs that look equal are */
function rank(w: TimingWindow): [number, number] {
  return [Math.round(w.rain * 100), Math.round(w.mm)];
}

function better(a: TimingWindow, b: TimingWindow, dir: "min" | "max"): boolean {
  const [ar, am] = rank(a);
  const [br, bm] = rank(b);
  if (ar !== br) return dir === "min" ? ar < br : ar > br;
  if (am !== bm) return dir === "min" ? am < bm : am > bm;
  // equal rain and equal volume: the longer run is the more useful answer
  return a.len > b.len;
}

function bestRun(city: City, dir: "min" | "max", coldGuard: boolean): TimingWindow {
  let best: TimingWindow | null = null;
  for (let len = RUN_MIN; len <= RUN_MAX; len++) {
    for (let a = 1; a <= 52; a++) {
      const w = runAt(city, a, len);
      if (coldGuard && dir === "min" && w.hi < COLD_HI) continue;
      if (!best || better(w, best, dir)) best = w;
    }
  }
  // a city with no mild week at all keeps its honest answer rather than none
  return best ?? bestRun(city, dir, false);
}

const CACHE = new Map<string, CityTiming>();

export function timingOf(city: City): CityTiming {
  const hit = CACHE.get(city.slug);
  if (hit) return hit;

  const acc = Array.from({ length: 12 }, () => ({ rain: 0, mm: 0, hi: 0, lo: 0, n: 0 }));
  let minRain = Infinity;
  let maxRain = -Infinity;
  for (let w = 1; w <= 52; w++) {
    const k = city.weeks[w - 1];
    const m = monthIndex(w, TIMING_YEAR);
    acc[m].rain += k.rain;
    acc[m].mm += k.mm;
    acc[m].hi += k.tmax;
    acc[m].lo += k.tmin;
    acc[m].n += 1;
    if (k.rain < minRain) minRain = k.rain;
    if (k.rain > maxRain) maxRain = k.rain;
  }

  const months: MonthCell[] = acc.map((x, m) => {
    const rain = x.n ? x.rain / x.n : 0;
    const mm = x.n ? x.mm / x.n : 0;
    return {
      m,
      rain,
      mm,
      hi: x.n ? x.hi / x.n : 0,
      lo: x.n ? x.lo / x.n : 0,
      tone: barTone(rain, mm),
    };
  });

  const out: CityTiming = {
    months,
    dry: bestRun(city, "min", true),
    wet: bestRun(city, "max", false),
    minRain,
    maxRain,
    even: maxRain - minRain <= EVEN_SPREAD,
  };
  CACHE.set(city.slug, out);
  return out;
}

export { rainDaysText, rainBandText, weekName, runLabel, monthSpan, monthName, TIMING_YEAR } from "./timing-words";
