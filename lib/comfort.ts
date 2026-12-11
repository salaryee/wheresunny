import type { Lang } from "./types";

/**
 * A week is graded on two axes that a traveller actually feels:
 *
 *   · how often it rains — rainy days in the 7-day week
 *   · how much falls      — the week's rain total in mm
 *
 * Neither alone is enough. Rainy days alone sold a week of three dull days as
 * "mixed" even when it brought 90 mm in a monsoon downpour, and the same count
 * described a week of three 4-mm drizzles. Both levels come from the WMO
 * 1991–2020 normals for the city's own station (see
 * notes/wheresunny-climate-consistent-model-2026-12-11.md, §0):
 *
 *   ☀️ ideal  rainy days ≤ 1.5  and  mm ≤ 25
 *   🌤️ clear  rainy days ≤ 2.5  and  mm ≤ 50
 *   🌧️ wet    rainy days ≥ 4.5  or  (rainy days ≥ 2 and days × mm ≥ 90)
 *   ⛅ mixed  everything else
 *
 * v7 widened the two clear cuts by half a rainy day (1.0/2.0 → 1.5/2.5 days,
 * 20/40 → 25/50 mm). The 2026 out-of-time check (notes/wheresunny-2026-oot-
 * validation-2026-12-11.md, §6) showed a 10-year mean compresses the year's spread
 * (SD 1.14 vs 1.91 days), so 39% of predicted weeks sit inside the 1–2 day band and
 * the labels flip at the old cuts: ☀️ came out 22% of weeks where the observed
 * share is 44%. Moving each cut half a day lifted exact agreement 38.5→46.5%
 * (ground stations) and 41.4→46.5% (NASA, 246 cities) without adding a single
 * serious miss (☀️/🌤️ weeks that were really wet stayed ~11%).
 *
 * Temperature only steps in as a guard, so a 38°C or a freezing week is never sold
 * as the clearest sky. The same rule is mirrored in
 * scripts/build_weekly_data.py (`sky_rank`) so the precomputed best windows, the
 * explorer order and the finder-card wording cannot disagree with the colour.
 */
export type Tone = "ideal" | "clear" | "mixed" | "wet";

export type Band = {
  emoji: string;
  ko: string;
  en: string;
  tone: Tone;
};

export const BANDS: Record<Tone, Band> = {
  ideal: { emoji: "☀️", ko: "아주 맑음", en: "Ideal", tone: "ideal" },
  clear: { emoji: "🌤️", ko: "대체로 맑음", en: "Mostly clear", tone: "clear" },
  mixed: { emoji: "⛅", ko: "맑다 흐렸다", en: "Mixed skies", tone: "mixed" },
  wet: { emoji: "🌧️", ko: "비 잦음", en: "Rainy", tone: "wet" },
};

/** the four grades, coldest-first order for legends and matchup tables */
export const TONE_ORDER: Tone[] = ["ideal", "clear", "mixed", "wet"];

/** the grade before the temperature guard — the two rain axes alone */
export function toneOf(rain: number, mm: number): Tone {
  if (rain <= 1.5 && mm <= 25) return "ideal";
  if (rain <= 2.5 && mm <= 50) return "clear";
  if (rain >= 4.5 || (rain >= 2.0 && rain * mm >= 90)) return "wet";
  return "mixed";
}

export function gradeOf(rain: number, mm: number, tmax?: number): Band {
  let tone = toneOf(rain, mm);
  if (tone === "ideal" && typeof tmax === "number" && (tmax >= 36 || tmax < 5)) tone = "clear";
  return BANDS[tone];
}

export function gradeState(rain: number, mm: number, tmax: number | undefined, lang: Lang): string {
  const b = gradeOf(rain, mm, tmax);
  return `${b.emoji} ${lang === "ko" ? b.ko : b.en}`;
}

/** 0 rainy · 1 mixed · 2 clear · 3 ideal — for sorting, same order the site shows */
export function gradeRank(rain: number, mm: number, tmax?: number): 0 | 1 | 2 | 3 {
  const tone = gradeOf(rain, mm, tmax).tone;
  return tone === "ideal" ? 3 : tone === "clear" ? 2 : tone === "mixed" ? 1 : 0;
}

/** "쾌적 84점" · "84/100" — the number always reads as a score out of 100 */
export function comfortScore(score: number, lang: Lang): string {
  return lang === "ko" ? `쾌적 ${score}점` : `${score}/100`;
}

export function comfortLabel(lang: Lang): string {
  return lang === "ko" ? "여행 쾌적도" : "Weather fit";
}

/** tailwind text colour for a grade (4.5:1+ on white) */
export function gradeToneClass(rain: number, mm: number, tmax?: number): string {
  const tone = gradeOf(rain, mm, tmax).tone;
  if (tone === "ideal") return "text-[#A86000]";
  if (tone === "clear") return "text-[#0C7C58]";
  if (tone === "wet") return "text-[#3F6C93]";
  return "text-[#5A6678]";
}

/**
 * The four grade colours as cell backgrounds. Pale on purpose: the coloured icon
 * (components/WeatherGlyph) is what carries the meaning, and a saturated cell
 * fought it. Text on every cell still clears 4.5:1 (checked in
 * scripts/verify_ui.py: `lowContrast` must stay 0).
 */
export const BAND_BG: Record<Tone, string> = {
  ideal: "bg-[#FFE7A8]",
  clear: "bg-[#FFF6DF]",
  mixed: "bg-[#E9EFF7]",
  wet: "bg-[#D7E6F8]",
};

/** the same four colours as raw hex, for SVG/OG use where a class cannot reach */
export const BAND_HEX: Record<Tone, string> = {
  ideal: "#FFE7A8",
  clear: "#FFF6DF",
  mixed: "#E9EFF7",
  wet: "#D7E6F8",
};

/** dark text that stays legible on the cell colour above (7:1+) */
export const BAND_INK: Record<Tone, string> = {
  ideal: "text-[#5B3200]",
  clear: "text-[#5B3200]",
  mixed: "text-[#2F4A63]",
  wet: "text-[#0E2C42]",
};

/** legend rows in the same order the eye scans them: clearest first */
export const BAND_LEGEND: { tone: Tone; ko: string; en: string }[] = [
  { tone: "ideal", ko: "아주 맑음", en: "Ideal" },
  { tone: "clear", ko: "대체로 맑음", en: "Mostly clear" },
  { tone: "mixed", ko: "맑다 흐렸다", en: "Mixed" },
  { tone: "wet", ko: "비 잦음", en: "Rainy" },
];
