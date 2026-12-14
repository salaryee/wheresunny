import type { Lang } from "./types";
import { MONTHS_EN_LONG } from "./format";

/**
 * The twelve monthly landing pages, and the two address shapes they live at:
 * `/best-time/february` and `/ko/month/2`.
 *
 * This file is deliberately free of the dataset import — the explorer is a client
 * component and links to these pages too, and it must not pull 239 cities' weekly
 * data into its bundle just to draw a row of month chips.
 */

export const MONTH_SLUGS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
] as const;

/** "february" → 1, anything else → null (the route turns that into a 404) */
export function monthFromSlug(slug: string): number | null {
  const i = (MONTH_SLUGS as readonly string[]).indexOf(slug.toLowerCase());
  return i < 0 ? null : i;
}

/** 1..12 as a number, or null — the Korean route's param is the plain month */
export function monthFromNumber(raw: string): number | null {
  if (!/^\d{1,2}$/.test(raw)) return null;
  const n = Number(raw);
  return n >= 1 && n <= 12 ? n : null;
}

/** `/best-time/february` · `/ko/month/2` — index 0 = January */
export function monthPath(lang: Lang, month: number): string {
  return lang === "ko" ? `/ko/month/${month + 1}` : `/best-time/${MONTH_SLUGS[month]}`;
}

/** every monthly page, in the order the navigation shows them */
export function monthNav(lang: Lang): { month: number; slug: string; label: string }[] {
  return MONTH_SLUGS.map((slug, m) => ({
    month: m,
    slug,
    label: lang === "ko" ? `${m + 1}월` : MONTHS_EN_LONG[m].slice(0, 3),
  }));
}
