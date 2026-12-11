import type { City, WeekCell } from "./types";
import { kstMonth, monthIndex } from "./format";
import { gradeOf } from "./comfort";

/**
 * The home board answers one question in one second: "is next month a good time
 * to go to the places people actually go?" It needs a month, not a week, so the
 * 52 weekly cells are averaged per calendar month.
 */

export type SignalKey = "ideal" | "fine" | "rain" | "cold";

export type MonthOutlook = {
  rain: number; // rainy days in a 7-day week
  mm: number; // rain total of a week (mm)
  tmax: number;
  tmin: number;
  score: number;
};

/** week 1 = Jan 1-7 in 2027 (Jan 1 is a Friday), the same reference the year grid uses */
const REF_YEAR = 2027;

/** the month one month from now in Korea — December gives January (0) */
export function nextMonth(now: Date = new Date()): number {
  return (kstMonth(now) + 1) % 12;
}

/** the average of a calendar month's weeks; null when a month has no week cells */
export function monthOutlook(city: City, month: number): MonthOutlook | null {
  const cells = city.weeks.filter((_, i) => monthIndex(i + 1, REF_YEAR) === month);
  if (!cells.length) return null;
  const avg = (pick: (c: WeekCell) => number) => cells.reduce((sum, c) => sum + pick(c), 0) / cells.length;
  return {
    rain: avg((c) => c.rain),
    mm: avg((c) => c.mm),
    tmax: avg((c) => c.tmax),
    tmin: avg((c) => c.tmin),
    score: avg((c) => c.score),
  };
}

/**
 * Four states, in the order a traveller weighs them:
 *  · cold first — a freezing month is the one fact that changes the packing list,
 *    and a snowy week should not be sold as "rainy"
 *  · then the same two-axis sky grade the city page draws, so a row that says
 *    "비 잦아 피하세요" is a row whose month grades 🌧️
 *  · then the weather-fit score decides between "go" and "fine"
 */
export function signalFor(o: MonthOutlook): SignalKey {
  if (o.tmax <= 10) return "cold";
  const tone = gradeOf(o.rain, o.mm, o.tmax).tone;
  if (tone === "wet") return "rain";
  if (tone === "ideal" || (tone === "clear" && o.score >= 78)) return "ideal";
  return "fine";
}

/** best first: the home board reads top-down as a shortlist */
export const SIGNAL_ORDER: Record<SignalKey, number> = { ideal: 0, fine: 1, rain: 2, cold: 3 };

export function compareSignals(
  a: { k: SignalKey; score: number },
  b: { k: SignalKey; score: number }
): number {
  return SIGNAL_ORDER[a.k] - SIGNAL_ORDER[b.k] || b.score - a.score;
}

/** temperatures as the reader sees them (unit handled at the edge) */
export function roundTemp(c: number): number {
  const n = Math.round(c);
  return n === 0 ? 0 : n;
}
