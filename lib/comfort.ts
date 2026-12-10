import type { Lang } from "./types";

/** A 0–100 "weather fit" score reads as a plain state first, a number second. */
export type ComfortBand = {
  emoji: string;
  ko: string;
  en: string;
  tone: "ideal" | "clear" | "mixed" | "wet";
};

export function comfortBand(score: number): ComfortBand {
  if (score >= 85) return { emoji: "☀️", ko: "아주 맑음", en: "Ideal", tone: "ideal" };
  if (score >= 70) return { emoji: "🌤️", ko: "대체로 맑음", en: "Mostly clear", tone: "clear" };
  if (score >= 50) return { emoji: "⛅", ko: "맑다 흐렸다", en: "Mixed skies", tone: "mixed" };
  return { emoji: "🌧️", ko: "비 잦음", en: "Rainy", tone: "wet" };
}

export function comfortState(score: number, lang: Lang): string {
  const b = comfortBand(score);
  return `${b.emoji} ${lang === "ko" ? b.ko : b.en}`;
}

/** "쾌적 84점" · "84/100" — the number always reads as a score out of 100 */
export function comfortScore(score: number, lang: Lang): string {
  return lang === "ko" ? `쾌적 ${score}점` : `${score}/100`;
}

export function comfortLabel(lang: Lang): string {
  return lang === "ko" ? "여행 쾌적도" : "Weather fit";
}

/** tailwind text colour for a band */
export function comfortToneClass(score: number): string {
  const tone = comfortBand(score).tone;
  if (tone === "ideal") return "text-[#B26A00]";
  if (tone === "clear") return "text-[#0E8A63]";
  if (tone === "wet") return "text-[#3F6C93]";
  return "text-[#5A6678]";
}
