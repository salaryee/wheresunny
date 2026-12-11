import type { Lang, Unit } from "./types";

export const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** full names, for a headline where an abbreviation reads as a table cell */
export const MONTHS_EN_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
export const MONTHS_KO = ["1월", "2월", "3월", "4월", "5월", "6월", "7월", "8월", "9월", "10월", "11월", "12월"];
export const WEEKDAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const WEEKDAYS_KO = ["일", "월", "화", "수", "목", "금", "토"];

/** week 1 = Jan 1-7 ... week 52 = Dec 24-31 (same definition as the data pipeline) */
export function weekStart(w: number, year: number): Date {
  const d = new Date(Date.UTC(year, 0, 1));
  d.setUTCDate(d.getUTCDate() + 7 * (w - 1));
  return d;
}

export function weekEnd(w: number, year: number): Date {
  const start = weekStart(w, year);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 6);
  const dec31 = new Date(Date.UTC(year, 11, 31));
  return end > dec31 ? dec31 : end;
}

/** week of the month that a week starts in: 1..5 (week 1 = days 1-7) */
export function weekOfMonth(w: number, year: number): number {
  return 1 + Math.floor((weekStart(w, year).getUTCDate() - 1) / 7);
}

export function monthIndex(w: number, year: number): number {
  return weekStart(w, year).getUTCMonth();
}

/**
 * The month it is right now in Korea (0–11).
 * The week picker and the year grid start here, so December sits at the top in December.
 */
export function kstMonth(now: Date = new Date()): number {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000).getUTCMonth();
}

/** twelve month indexes in calendar order from `start`: 11, 0, 1, … 10 */
export function monthsFrom(start: number): number[] {
  return Array.from({ length: 12 }, (_, i) => (start + i) % 12);
}

export function weekLabel(w: number, lang: Lang, year: number): string {
  const m = monthIndex(w, year);
  const k = weekOfMonth(w, year);
  return lang === "ko" ? `${MONTHS_KO[m]} ${k}주차` : `${MONTHS_EN[m]} Week ${k}`;
}

export function weekRange(w: number, lang: Lang, year: number): string {
  const s = weekStart(w, year);
  const e = weekEnd(w, year);
  if (lang === "ko") {
    return `${s.getUTCMonth() + 1}월 ${s.getUTCDate()}일(${WEEKDAYS_KO[s.getUTCDay()]}) – ${
      e.getUTCMonth() + 1
    }월 ${e.getUTCDate()}일(${WEEKDAYS_KO[e.getUTCDay()]}), ${year}`;
  }
  const fmt = (d: Date) =>
    `${WEEKDAYS_EN[d.getUTCDay()]} ${MONTHS_EN[d.getUTCMonth()]} ${d.getUTCDate()}`;
  return `${fmt(s)} – ${fmt(e)}, ${year}`;
}

/** compact range for dense pickers: "Jan 22 – 28" / "1월 22일 – 28일" */
export function weekRangeShort(w: number, lang: Lang, year: number): string {
  const s = weekStart(w, year);
  const e = weekEnd(w, year);
  if (lang === "ko") {
    if (s.getUTCMonth() === e.getUTCMonth()) {
      return `${s.getUTCMonth() + 1}월 ${s.getUTCDate()}–${e.getUTCDate()}일`;
    }
    return `${s.getUTCMonth() + 1}월 ${s.getUTCDate()}일 – ${e.getUTCMonth() + 1}월 ${e.getUTCDate()}일`;
  }
  if (s.getUTCMonth() === e.getUTCMonth()) {
    return `${MONTHS_EN[s.getUTCMonth()]} ${s.getUTCDate()} – ${e.getUTCDate()}`;
  }
  return `${MONTHS_EN[s.getUTCMonth()]} ${s.getUTCDate()} – ${MONTHS_EN[e.getUTCMonth()]} ${e.getUTCDate()}`;
}

export function dayLabel(d: Date, lang: Lang): string {
  return lang === "ko"
    ? `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`
    : `${MONTHS_EN[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

export function monthDayShort(d: Date, lang: Lang): string {
  return lang === "ko" ? `${d.getUTCMonth() + 1}/${d.getUTCDate()}` : `${MONTHS_EN[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** the 14 days starting at week `a`: used by the best-time hero */
export function fortnights(a: number, year: number, days = 14) {
  const s = weekStart(a, year);
  const e = new Date(s);
  e.setUTCDate(e.getUTCDate() + days - 1);
  return { start: s, end: e };
}

/** "Aug 20 – Sep 2" / "8/20–9/2" for an arbitrary pair of days */
export function dayRangeText(start: Date, end: Date, lang: Lang): string {
  if (lang === "ko") return `${start.getUTCMonth() + 1}/${start.getUTCDate()}–${end.getUTCMonth() + 1}/${end.getUTCDate()}`;
  if (start.getUTCMonth() === end.getUTCMonth())
    return `${MONTHS_EN[start.getUTCMonth()]} ${start.getUTCDate()} – ${end.getUTCDate()}`;
  return `${MONTHS_EN[start.getUTCMonth()]} ${start.getUTCDate()} – ${MONTHS_EN[end.getUTCMonth()]} ${end.getUTCDate()}`;
}

/** compact two-week label: "Aug weeks 3–4" / "8월 3–4주차" */
export function weekSpanLabel(a: number, b: number, lang: Lang, year: number): string {
  const ma = monthIndex(a, year);
  const mb = monthIndex(b, year);
  const wa = weekOfMonth(a, year);
  const wb = weekOfMonth(b, year);
  if (lang === "ko") {
    if (ma === mb) return `${MONTHS_KO[ma]} ${wa}–${wb}주차`;
    return `${MONTHS_KO[ma]} ${wa}주차–${MONTHS_KO[mb]} ${wb}주차`;
  }
  if (ma === mb) return `${MONTHS_EN[ma]} weeks ${wa}–${wb}`;
  return `${MONTHS_EN[ma]} W${wa} – ${MONTHS_EN[mb]} W${wb}`;
}

/** the year a week should be shown for: the first occurrence that is not in the past */
export function weekYear(w: number, now: Date = new Date()): number {
  const currentWeek = Math.min(52, Math.floor((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.UTC(now.getUTCFullYear(), 0, 1)) / 86400000 / 7) + 1);
  return w >= currentWeek ? now.getUTCFullYear() : now.getUTCFullYear() + 1;
}

export function currentWeek(now: Date = new Date()): number {
  const ms = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.UTC(now.getUTCFullYear(), 0, 1);
  return Math.min(52, Math.floor(ms / 86400000 / 7) + 1);
}

export function toUnit(c: number, unit: Unit): number {
  return unit === "c" ? Math.round(c) : Math.round(c * 1.8 + 32);
}

export function tempText(c: number, unit: Unit): string {
  return `${toUnit(c, unit)}°`;
}

export function coords(lat: number, lon: number): string {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lon >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(2)}°${ns} ${Math.abs(lon).toFixed(2)}°${ew}`;
}

export function scoreColor(score: number): string {
  // 20 deep blue -> 58 pale -> 72 neutral -> 82 light amber -> 100 amber
  const stops: [number, string][] = [
    [20, "#4C7EA8"],
    [58, "#CFDCE8"],
    [72, "#EDEFF2"],
    [82, "#FADCA6"],
    [100, "#F5A524"],
  ];
  if (score <= stops[0][0]) return stops[0][1];
  if (score >= stops[stops.length - 1][0]) return stops[stops.length - 1][1];
  for (let i = 0; i < stops.length - 1; i++) {
    const [a, ca] = stops[i];
    const [b, cb] = stops[i + 1];
    if (score >= a && score <= b) {
      const t = (score - a) / (b - a);
      return mix(ca, cb, t);
    }
  }
  return "#F5A524";
}

function mix(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const p = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${p[0]}, ${p[1]}, ${p[2]})`;
}

export function beadClass(b: string): "sun" | "part" | "rain" {
  return b === "2" ? "rain" : b === "1" ? "part" : "sun";
}

/** sunny days (no rain symbol) across a run of week bead strings */
export function sunnyDays(beads: string[]): number {
  return beads.join("").split("").filter((b) => b === "0").length;
}
