import type { Lang } from "./types";

/**
 * A week is graded by the sky, not the thermometer: how many of its 7 days are
 * likely to rain. Temperature only steps in as a guard, so a 38°C or a freezing
 * week is never sold as the clearest sky (see
 * notes/wheresunny-model-backtest-2026-12-11.md, §6).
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

/** rainy days in the week → grade: ≤1 / ≤2 / ≤3.5 / more */
export function gradeOf(rain: number, tmax?: number): Band {
  let tone: Tone;
  if (rain <= 1.0) tone = "ideal";
  else if (rain <= 2.0) tone = "clear";
  else if (rain <= 3.5) tone = "mixed";
  else tone = "wet";
  if (tone === "ideal" && typeof tmax === "number" && (tmax >= 36 || tmax < 5)) tone = "clear";
  return BANDS[tone];
}

export function gradeState(rain: number, tmax: number | undefined, lang: Lang): string {
  const b = gradeOf(rain, tmax);
  return `${b.emoji} ${lang === "ko" ? b.ko : b.en}`;
}

/** "쾌적 84점" · "84/100" — the number always reads as a score out of 100 */
export function comfortScore(score: number, lang: Lang): string {
  return lang === "ko" ? `쾌적 ${score}점` : `${score}/100`;
}

export function comfortLabel(lang: Lang): string {
  return lang === "ko" ? "여행 쾌적도" : "Weather fit";
}

/** tailwind text colour for a grade */
export function gradeToneClass(rain: number, tmax?: number): string {
  const tone = gradeOf(rain, tmax).tone;
  if (tone === "ideal") return "text-[#A86000]";
  if (tone === "clear") return "text-[#0C7C58]";
  if (tone === "wet") return "text-[#3F6C93]";
  return "text-[#5A6678]";
}

/** the four grade colours, shared by the year grid and the week picker */
export const BAND_BG: Record<Tone, string> = {
  ideal: "bg-[#F2A33A]",
  clear: "bg-[#F8CE8C]",
  mixed: "bg-[#DFE8F2]",
  wet: "bg-[#9BB7D2]",
};

/** the mini weather icon drawn inside a coloured cell, dark enough to read on it
 *  (all four pairs clear 7:1 — checked in scripts/check_contrast.mjs) */
export const BAND_INK: Record<Tone, string> = {
  ideal: "text-[#3D1F00]",
  clear: "text-[#5A3200]",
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
