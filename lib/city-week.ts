import type { Lang, WeekCell } from "./types";
import { gradeOf } from "./comfort";
import {
  MONTHS_EN,
  MONTHS_KO,
  WEEKDAYS_EN,
  WEEKDAYS_KO,
  monthIndex,
  weekEnd,
  weekOfMonth,
  weekStart,
} from "./format";
import { rainDaysText } from "./timing-words";
import { withJosa } from "./v3";

/**
 * The small words of a city week, shared by the chart, the sticky panel and the
 * shift card.
 *
 * A week is a real calendar week — `w1` is Jan 1–7, `w52` is Dec 24–30 — so every
 * label here is derived from `lib/format`, the same functions the data pipeline
 * bins on. Nothing is estimated: the only figure the dataset carries is a 10-year
 * weekly normal, and every sentence says so.
 */

/** "2월 3주" · "Feb W3" — the way a traveller says a week */
export function weekShort(w: number, lang: Lang, year: number): string {
  const m = monthIndex(w, year);
  const k = weekOfMonth(w, year);
  return lang === "ko" ? `${MONTHS_KO[m]} ${k}주` : `${MONTHS_EN[m]} W${k}`;
}

/** "2월 3주" · "Feb W3" — the panel's week name; v10.2 dropped the grid number `(8주차)` */
export function weekTitle(w: number, lang: Lang, year: number): string {
  const m = monthIndex(w, year);
  const k = weekOfMonth(w, year);
  return lang === "ko" ? `${MONTHS_KO[m]} ${k}주` : `${MONTHS_EN[m]} W${k}`;
}

/** a daytime–nighttime gap of this many °C (or more) is worth packing for */
export const SWING_PACK_C = 8;

/**
 * v10.2 (2026-12-24) the selected week's value-first heading — what the week asks of
 * the traveller, from the week's own grade and diurnal swing:
 *
 *   ☀️/🌤️ + swing < 8°  → `2월 1주, 가볍게 떠나셔도 돼요`
 *   ☀️/🌤️ + swing ≥ 8°  → `2월 1주, 비는 적고 일교차만 챙기세요`
 *   ⛅ mixed            → `2월 1주, 접이식 우산 정도만 챙기세요`
 *   🌧️ wet              → `2월 1주, 우산과 방수 신발 챙기세요`
 *
 * The grid week number (`(6주차)`) is never printed anywhere on the screen.
 */
export function weekHeading(k: WeekCell, w: number, lang: Lang, year: number): string {
  const label = weekTitle(w, lang, year);
  const tone = gradeOf(k.rain, k.mm, k.tmax).tone;
  const swing = k.tmax - k.tmin;
  if (lang === "ko") {
    if (tone === "wet") return `${label}, 우산과 방수 신발 챙기세요`;
    if (tone === "mixed") return `${label}, 접이식 우산 정도만 챙기세요`;
    return swing >= SWING_PACK_C ? `${label}, 비는 적고 일교차만 챙기세요` : `${label}, 가볍게 떠나셔도 돼요`;
  }
  if (tone === "wet") return `${label}: bring an umbrella and waterproof shoes`;
  if (tone === "mixed") return `${label}: a packable umbrella is enough`;
  return swing >= SWING_PACK_C ? `${label}: little rain, pack for the day–night swing` : `${label}: pack light and go`;
}

/** "2027년 2월 19일(금) ~ 2월 25일(목)" · "Fri, Feb 19 – Thu, Feb 25, 2027" */
export function weekDates(w: number, lang: Lang, year: number): string {
  const s = weekStart(w, year);
  const e = weekEnd(w, year);
  if (lang === "ko") {
    const a = `${s.getUTCMonth() + 1}월 ${s.getUTCDate()}일(${WEEKDAYS_KO[s.getUTCDay()]})`;
    const b = `${e.getUTCMonth() + 1}월 ${e.getUTCDate()}일(${WEEKDAYS_KO[e.getUTCDay()]})`;
    return `${year}년 ${a} ~ ${b}`;
  }
  const a = `${WEEKDAYS_EN[s.getUTCDay()]}, ${MONTHS_EN[s.getUTCMonth()]} ${s.getUTCDate()}`;
  const b = `${WEEKDAYS_EN[e.getUTCDay()]}, ${MONTHS_EN[e.getUTCMonth()]} ${e.getUTCDate()}`;
  return `${a} – ${b}, ${year}`;
}

/** the short date pair a share line carries: "2/19~2/25" · "Feb 19–25" */
export function weekDatesShort(w: number, lang: Lang, year: number): string {
  const s = weekStart(w, year);
  const e = weekEnd(w, year);
  if (lang === "ko") return `${s.getUTCMonth() + 1}/${s.getUTCDate()}~${e.getUTCMonth() + 1}/${e.getUTCDate()}`;
  if (s.getUTCMonth() === e.getUTCMonth()) return `${MONTHS_EN[s.getUTCMonth()]} ${s.getUTCDate()}–${e.getUTCDate()}`;
  return `${MONTHS_EN[s.getUTCMonth()]} ${s.getUTCDate()}–${MONTHS_EN[e.getUTCMonth()]} ${e.getUTCDate()}`;
}

/** is `w` inside the run a…b, which may wrap New Year (w50 → w4)? */
export function inRun(w: number, a: number, b: number): boolean {
  return a <= b ? w >= a && w <= b : w >= a || w <= b;
}

/** how many weeks from `from` to `to` walking forward through the year (1…51) */
export function weeksAhead(from: number, to: number): number {
  return ((to - from + 52 - 1) % 52) + 1;
}

/**
 * One line under the city name: the run the year is driest in, in words, and how
 * often it rains there. The same 10-year normals the chart draws, no adjectives
 * the data cannot carry.
 */
export function climateLine(dry: { a: number; b: number; rain: number }, lang: Lang, year: number): string {
  const span = dry.a === dry.b ? weekShort(dry.a, lang, year) : runWords(dry.a, dry.b, lang, year);
  const rain = rainDaysText(dry.rain, lang);
  if (lang === "ko") return `${withJosa(span, "이", "가")} 가장 맑아요 · ${rain}`;
  return `Clearest ${span} · ${rain}`;
}

/** "12월 3주 ~ 2월 1주" · "Dec W3 – Feb W1" — a run across the calendar, never renumbered */
export function runWords(a: number, b: number, lang: Lang, year: number): string {
  const wa = weekShort(a, lang, year);
  const wb = weekShort(b, lang, year);
  return lang === "ko" ? `${wa} ~ ${wb}` : `${wa} – ${wb}`;
}

/** the rain figure in a third of the panel: "주당 비 1일" · "~1 day/wk" */
export function rainValue(rain: number, lang: Lang): string {
  if (lang === "ko") return rainDaysText(rain, lang);
  if (rain < 0.5) return "<1 day/wk";
  const n = Math.round(rain);
  return `${rain >= 6.5 ? "Daily" : `~${n} ${n === 1 ? "day" : "days"}`}${rain >= 6.5 ? "" : "/wk"}`;
}

/**
 * What the week asks you to put in the bag, from the week's own numbers: rain
 * frequency and volume, the afternoon high and the night low. Nothing else.
 */
export function packTips(k: WeekCell, lang: Lang): string[] {
  const out: string[] = [];
  if (k.rain >= 4.5) out.push(lang === "ko" ? "우산" : "umbrella");
  else if (k.rain >= 2.5) out.push(lang === "ko" ? "접이식 우산" : "packable umbrella");
  if (k.mm >= 40) out.push(lang === "ko" ? "방수 신발" : "waterproof shoes");
  if (k.tmax >= 32) out.push(lang === "ko" ? "모자·선크림" : "hat & sunscreen");
  if (k.tmax < 10) out.push(lang === "ko" ? "따뜻한 겉옷" : "a warm coat");
  if (k.tmin <= 5) out.push(lang === "ko" ? "장갑·목도리" : "gloves & scarf");
  else if (k.tmin <= 12) out.push(lang === "ko" ? "얇은 겉옷" : "a light layer");
  return out.slice(0, 3);
}
