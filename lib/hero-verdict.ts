import type { VerdictFact } from "./home-types";

/**
 * The hero's `1초 판정` (v6, 2026-12-23): when a reader has chosen BOTH a month and a
 * destination, the home answers in one card right under the hero sentence — rainy
 * month (amber), good month (mint) or an ordinary one (neutral grey).
 *
 * Pure and client-safe: the server packs every city's 12 monthly averages once
 * (lib/home-verdict.ts) and this module unpacks the one month the reader picked, so
 * the number printed on the home is the same monthly average the city page and the
 * `몇 월에 떠나세요?` section draw (lib/signal.ts `monthOutlook`).
 */

/** the three verdict states — 0 ordinary · 1 good to go · 2 rainy */
export const VERDICT_MID = 0;
export const VERDICT_GOOD = 1;
export const VERDICT_WARN = 2;
export type VerdictClass = typeof VERDICT_MID | typeof VERDICT_GOOD | typeof VERDICT_WARN;

/**
 * Pack one month of a city into two integers.
 *   · rainHi  = rainy days ×10 ×1000 + (daytime high ×10 + 200)   — rain 0–58, high −9.3…43.5°C
 *   · weekCls = clearest week of the month (1–52) ×3 + verdict class
 * Both stay well inside exact integer range, and two numbers per month keep the whole
 * 239-city table around 18 KB of JSON in the prerendered home.
 */
export function packVerdictMonth(rain10: number, hi10: number, week: number, cls: VerdictClass): [number, number] {
  return [rain10 * 1000 + (hi10 + 200), week * 3 + cls];
}

export type MonthVerdict = {
  cls: VerdictClass;
  /** rainy days in a 7-day week (one decimal) */
  rain: number;
  /** daytime high, °C */
  hi: number;
  /** the clearest week whose start falls in this month — where `{M}월 상세 보기 →` opens */
  week: number;
};

export function verdictOf(fact: VerdictFact, month: number): MonthVerdict {
  const a = fact.m[month * 2] ?? 0;
  const b = fact.m[month * 2 + 1] ?? 0;
  return {
    rain: Math.floor(a / 1000) / 10,
    hi: ((a % 1000) - 200) / 10,
    week: Math.floor(b / 3),
    cls: ((b % 3) as VerdictClass),
  };
}

/** the city's clearest month under the 5–35.5°C guard — the `대신 … 추천` / `가장 맑은 … 비교` target */
export function bestOf(fact: VerdictFact): { month: number; week: number; rain: number } {
  return { month: fact.best, week: fact.bestWeek, rain: fact.bestRain10 / 10 };
}
