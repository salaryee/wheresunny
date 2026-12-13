import type { Lang } from "./types";

/**
 * Rainy days are shown as everyday language, never as a decimal:
 *   0.6 → "하루 정도" · "~1 day"
 * Aligned with the data: a rainy day is a day with ≥1 mm of rain.
 */
function bucket(rain: number): 0 | 1 | 2 | 3 | 4 | "many" {
  if (rain < 0.35) return 0;
  if (rain < 1.5) return 1;
  if (rain < 2.5) return 2;
  if (rain < 3.5) return 3;
  if (rain < 3.9) return 4;
  return "many";
}

/** the same bucketing the reader sees, as a number (0 none … 6 daily) — comparisons use it */
export function rainLevel(rain: number): number {
  const b = bucket(rain);
  return b === "many" ? 6 : b;
}

/** short form for a value field: "하루 정도" · "~1 day" */
export function rainShort(rain: number, lang: Lang): string {
  const b = bucket(rain);
  const n = Math.round(rain);
  if (lang === "ko") {
    if (b === 0) return "거의 없음";
    if (b === 1) return "하루 정도";
    if (b === 2) return "2일 정도";
    if (b === 3) return "3일 정도";
    if (b === 4) return "절반 넘게";
    if (n >= 7) return "매일";
    if (n >= 6) return "거의 매일";
    return `${n}일 정도`;
  }
  if (b === 0) return "Rarely";
  if (b === 1) return "~1 day";
  if (b === 2) return "~2 days";
  if (b === 3) return "~3 days";
  if (n >= 7) return "Every day";
  if (n >= 6) return "Almost daily";
  return `~${n} days`;
}

/**
 * The rain inside a multi-week dry window, as one clause that sits after a comma:
 * "주당 비는 하루 정도이고" · "about 1 rainy day a week" · "barely any rain".
 * `rainShort` alone cannot be dropped into a sentence — "Rarely of rain a week" —
 * so every page and metadata line describing the dry run uses this instead.
 *
 * Korean joins on 고, not on a bare noun: the description and the FAQ read
 * "이 기간 주당 비는 거의 없고, 낮 최고 22°" — the old "…거의 없음, 낮 최고" ended a
 * clause on 없음, which a reader stumbles over before the temperature.
 */
export function dryWindowRain(rain: number, lang: Lang): string {
  const b = bucket(rain);
  const n = Math.round(rain);
  if (lang === "ko") {
    if (b === 0) return "주당 비는 거의 없고";
    if (b === 4) return "주당 비는 절반 넘게 오고";
    if (b === "many") return n >= 7 ? "주당 비는 매일 오고" : "주당 비는 거의 매일 오고";
    return `주당 비는 ${b === 1 ? "하루" : `${b}일`} 정도이고`;
  }
  if (b === 0) return "barely any rain";
  if (b === 4 || b === "many") return "rain most days";
  return `about ${n} rainy ${n === 1 ? "day" : "days"} a week`;
}

/**
 * The per-week figure as the og card and the week title print it:
 * "주당 비 3일" · "주당 비 거의 없음" · "3 rainy days/wk" · "<1 rainy day/wk".
 * `rainDaysText` says the same thing with a verb ("주당 비 3일" is only the value), so
 * the two stay separate: one is a label, one is a sentence.
 *
 * Under half a day Korean says 거의 없음, not the arithmetic "1일 미만": this line is a
 * page title ("리마 10월 2주 날씨 — 주당 비 거의 없음"), and the reader's own words are
 * what belongs in a title.
 */
export function rainDaysPerWeek(rain: number, lang: Lang): string {
  const n = Math.round(rain);
  if (lang === "ko") return rain < 0.5 ? "주당 비 거의 없음" : `주당 비 ${n}일`;
  return rain < 0.5 ? "<1 rainy day/wk" : `${n} rainy ${n === 1 ? "day" : "days"}/wk`;
}

/** the week, as a sentence: "7일 중 하루 정도 비가 와요" */
export function rainSentence(rain: number, lang: Lang): string {
  const b = bucket(rain);
  const n = Math.round(rain);
  if (lang === "ko") {
    if (b === 0) return "이번 주는 비가 거의 없어요";
    if (b === 4) return "7일 중 절반 넘게 비가 와요";
    if (b === "many") {
      if (n >= 7) return "7일 내내 비가 와요";
      return `7일 중 ${n}일 정도 비가 와요`;
    }
    return `7일 중 ${b === 1 ? "하루" : `${b}일`} 정도 비가 와요`;
  }
  if (b === 0) return "Rarely rains this week";
  if (b === 4) return "Rain on more than half of the days";
  if (b === "many") {
    if (n >= 7) return "Rain every day this week";
    return `Rain on ~${n} of 7 days`;
  }
  return `Rain on ~${b} of 7 days`;
}

/** 7-day basis, no verb: "7일 중 하루 정도" · "~1 of 7 days" */
export function rainOf7(rain: number, lang: Lang): string {
  const b = bucket(rain);
  const n = Math.round(rain);
  if (lang === "ko") {
    if (b === 0) return "7일 중 거의 없음";
    if (b === 4) return "7일 중 절반 넘게";
    if (b === "many") return n >= 7 ? "7일 내내" : `7일 중 ${n}일 정도`;
    return `7일 중 ${b === 1 ? "하루" : `${b}일`} 정도`;
  }
  if (b === 0) return "No rain";
  if (b === 4) return "More than half of 7 days";
  if (b === "many") return n >= 7 ? "All 7 days" : `~${n} of 7 days`;
  return `~${b} of 7 days`;
}

/** per-week figure inside a two-week window: "주당 하루 정도" · "~1/wk" */
export function rainPerWeek(rain: number, lang: Lang): string {
  const b = bucket(rain);
  const n = Math.round(rain);
  if (lang === "ko") {
    if (b === 0) return "주당 거의 없음";
    return `주당 ${rainShort(rain, lang)}`;
  }
  if (b === 0) return "dry";
  if (n >= 7) return "every day";
  if (n >= 6) return "most days";
  return `~${n} day${n === 1 ? "" : "s"}/wk`;
}

/** the whole two-week window: "2주 중 2일 정도" · "~2 of 14 days" */
export function rainSentence2w(rain: number, lang: Lang): string {
  const two = Math.round(rain * 2);
  if (lang === "ko") {
    if (bucket(rain) === 0) return "2주 내내 비가 거의 없어요";
    if (two >= 13) return "2주 내내 비가 와요";
    if (two <= 1) return "2주 중 하루 정도 비가 와요";
    return `2주 중 ${two}일 정도 비가 와요`;
  }
  if (bucket(rain) === 0) return "Dry for both weeks";
  if (two >= 13) return "Rain almost every day for two weeks";
  if (two <= 1) return "Rain on ~1 of 14 days";
  return `Rain on ~${two} of 14 days`;
}

/** compare screen: "건조한 날이 2일 더 많아요" */
export function drierBy(diff: number, lang: Lang): string {
  const n = Math.max(1, Math.round(diff));
  return lang === "ko" ? `건조한 날이 ${n}일 더 많아요` : `${n} more dry ${n === 1 ? "day" : "days"}`;
}

/**
 * compare banner/rows: "2일(23mm)" · "2 days (23 mm)".
 * A week with no rainy day reads 거의 없음 in Korean: "주당 비 0일(0mm)" is a count where
 * the reader needs the claim, and the compare description and share text both print it.
 */
export function rainMmShort(rain: number, mm: number, lang: Lang): string {
  const n = Math.round(rain);
  const m = Math.round(mm);
  if (lang === "ko") {
    if (n > 0) return `${n}일(${m}mm)`;
    return m > 0 ? `거의 없음(${m}mm)` : "거의 없음";
  }
  return `${n} ${n === 1 ? "day" : "days"} (${m} mm)`;
}
