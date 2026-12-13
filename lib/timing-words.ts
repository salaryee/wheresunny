import type { Lang } from "./types";
import { MONTHS_EN, MONTHS_KO, monthIndex, weekOfMonth } from "./format";

/**
 * How the timing data is spoken, on the server and in the browser. Pure formatting —
 * no dataset import — so a client card can label a week without pulling 239 cities
 * into the bundle.
 *
 * Weeks are the real calendar weeks (`w1` = Jan 1–7 … `w52` = Dec 24–31), never
 * renumbered into four per month: the label on a card and the week the city screen
 * opens must name the same seven days.
 */

/** the year the 52-week grid is binned on — shared with the data pipeline */
export const TIMING_YEAR = 2027;

/**
 * `주당 비 N일` — the one way rain frequency is stated on the home screen. Below half
 * a day it says `거의 없음`: that is the claim a reader wants, where `0일` would promise
 * a specific week nobody can promise and `1일 미만` is arithmetic read aloud.
 */
export function rainDaysText(rain: number, lang: Lang): string {
  if (rain < 0.5) return lang === "ko" ? "주당 비 거의 없음" : "under 1 rainy day/wk";
  const n = Math.round(rain);
  return lang === "ko" ? `주당 비 ${n}일` : `~${n} rainy ${n === 1 ? "day" : "days"}/wk`;
}

/** a band inside one run: `주당 비 3~4일` · `3–4 rainy days/wk` */
export function rainBandText(min: number, max: number, lang: Lang): string {
  // a band never starts at zero: "주당 비 0~2일" reads as a promise of dry weeks the
  // data cannot make, and the level below one day already has its own words
  const b = Math.max(1, Math.round(max));
  const a = Math.min(Math.max(1, Math.round(min)), b);
  if (a >= b) return rainDaysText(max, lang);
  return lang === "ko" ? `주당 비 ${a}~${b}일` : `${a}–${b} rainy days/wk`;
}

/** `2월 3주` · `Feb W3` — the calendar week a `w` number means */
export function weekName(w: number, lang: Lang): string {
  const m = monthIndex(w, TIMING_YEAR);
  const k = weekOfMonth(w, TIMING_YEAR);
  return lang === "ko" ? `${MONTHS_KO[m]} ${k}주` : `${MONTHS_EN[m]} W${k}`;
}

/**
 * `2월 3주 ~ 4월 2주` · `2월 3~4주` · `Feb W3 – Apr W2` · `Feb W3–W4`
 *
 * The one way a run of weeks is named on the home and city screens — the same shape on
 * all three when-cards, so `2월 말–3월 초` and `10월 2-3주차` never sit beside it.
 */
export function runLabel(a: number, b: number, lang: Lang): string {
  const ma = monthIndex(a, TIMING_YEAR);
  const mb = monthIndex(b, TIMING_YEAR);
  const wa = weekOfMonth(a, TIMING_YEAR);
  const wb = weekOfMonth(b, TIMING_YEAR);
  if (lang === "ko") {
    if (ma === mb) return wa === wb ? `${MONTHS_KO[ma]} ${wa}주` : `${MONTHS_KO[ma]} ${wa}~${wb}주`;
    return `${MONTHS_KO[ma]} ${wa}주 ~ ${MONTHS_KO[mb]} ${wb}주`;
  }
  if (ma === mb) return wa === wb ? `${MONTHS_EN[ma]} W${wa}` : `${MONTHS_EN[ma]} W${wa}–W${wb}`;
  return `${MONTHS_EN[ma]} W${wa} – ${MONTHS_EN[mb]} W${wb}`;
}

/** the badge's short span: `2~4월` · `12~2월` · `Feb–Apr` */
export function monthSpan(a: number, b: number, lang: Lang): string {
  const ma = monthIndex(a, TIMING_YEAR);
  const mb = monthIndex(b, TIMING_YEAR);
  if (lang === "ko") return ma === mb ? MONTHS_KO[ma] : `${MONTHS_KO[ma].replace("월", "")}~${MONTHS_KO[mb]}`;
  return ma === mb ? MONTHS_EN[ma] : `${MONTHS_EN[ma]}–${MONTHS_EN[mb]}`;
}

/** `1월` · `Jan` */
export function monthName(m: number, lang: Lang): string {
  return lang === "ko" ? MONTHS_KO[m] : MONTHS_EN[m];
}
