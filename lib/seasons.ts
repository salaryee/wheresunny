import { MONTHS_EN, MONTHS_KO } from "./format";
import type { Lang } from "./types";

/**
 * TourismAPI's monthly season index: 100 is an average month for the country,
 * measured on international arrivals over the last three years it can read.
 * 110 and up is a busy month, 90 and below a quiet one.
 *
 * The 12 numbers arrive on each city (data/seasons.json is joined by country code
 * at build time), so a screen carries only the one country it shows. Countries the
 * API does not cover stay empty — nothing is estimated.
 */
export type SeasonState = "peak" | "off" | "normal";
export type Season = { month: number; index: number; state: SeasonState };

export function seasonFor(months: number[] | null | undefined, month: number): Season | null {
  if (!months || month < 0 || month > 11) return null;
  const index = months[month];
  if (typeof index !== "number") return null;
  return { month, index, state: index >= 110 ? "peak" : index <= 90 ? "off" : "normal" };
}

export function seasonLabel(state: SeasonState, lang: Lang): string {
  if (state === "peak") return lang === "ko" ? "성수기 · 붐벼요" : "Peak season · busy";
  if (state === "off") return lang === "ko" ? "비수기 · 한산해요" : "Off season · quiet";
  return lang === "ko" ? "보통" : "Average";
}

/** "8월은 성수기 · 붐벼요" · "August: peak season · busy" */
export function seasonSentence(season: Season, lang: Lang): string {
  const label = seasonLabel(season.state, lang);
  return lang === "ko" ? `${MONTHS_KO[season.month]}은 ${label}` : `${MONTHS_EN[season.month]}: ${label}`;
}

/** tailwind text colour for the state, on white */
export function seasonToneClass(state: SeasonState): string {
  if (state === "peak") return "text-[#8A5200]";
  if (state === "off") return "text-[#35597F]";
  return "text-[#5A6678]";
}

/** the small month-name dot in the 52-week grid — only the months worth marking */
export function seasonDotClass(state: SeasonState): string {
  if (state === "peak") return "bg-[#D97706]";
  if (state === "off") return "bg-[#7FA6CC]";
  return "";
}
