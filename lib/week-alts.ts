import { gradeOf } from "./comfort";

/**
 * The city screen's wet-week alternatives (v8, 2026-12-23) — client-safe types
 * and the one condition that decides whether the card may appear at all.
 *
 * A week asks for alternatives only when it is a `비 잦은 주간`:
 *   · rainy days reach 3.0 a week (`rain >= 3.0`), or
 *   · the site's own grade is 🌧️ (`toneOf` wet — the same badge the week panel,
 *     the shift rows and the 52-week chart print for that week).
 * Any other week (맑음·무난) keeps the v4 screen exactly as it was: no card.
 *
 * The table itself is built on the server (lib/week-alts-server.ts) because it
 * has to read all 239 cities' 52 weekly cells.
 */

export type WeekAlt = {
  slug: string;
  /** the city name in the page's language */
  name: string;
  cc: string;
  /** weekly rainy days × 10 (printed as `비 0.5일`) */
  rain10: number;
  /** daytime high, °C (printed through the reader's unit) */
  hi: number;
  /** alphabetical `a-vs-b` when the pair with the current city is a protected
   *  compare pair (lib/seo-allowlist.ts) — the row then opens the comparison;
   *  otherwise the row opens the city page at the same week */
  pair: string | null;
};

/** one entry per week (index 0 = week 1); null when that week is not a rainy week */
export type WeekAltTable = (WeekAlt[] | null)[];

/** is this week a rainy enough week to offer drier alternatives? */
export function weekIsRainy(k: { rain: number; mm: number; tmax: number }): boolean {
  return k.rain >= 3.0 || gradeOf(k.rain, k.mm, k.tmax).tone === "wet";
}
