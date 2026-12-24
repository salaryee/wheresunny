import type { City } from "./types";
import { MONTHS_EN, MONTHS_KO, monthIndex, weekEnd, weekOfMonth, weekStart } from "./format";
import { gradeOf, type Tone } from "./comfort";
import { TIMING_YEAR } from "./timing-words";

/**
 * v10 city detail — the 12-month ranking and the week ranking inside one month.
 *
 * Both lists are read from the same 52 weekly cells the rest of the site draws
 * (month = the mean of the weeks that start inside it, the rule `monthOutlook`
 * already uses), so the number on a ranking row and the panel it opens cannot
 * disagree. Pure and client-safe: the city screen computes the two lists in the
 * browser from the city it already carries, with no request and no dataset import.
 *
 *   · month rank — under the same 5°C–35.5°C guard `bestMonthFor` uses: guarded
 *     months first, fewer rainy days → less rain → higher comfort score. The first
 *     row is the same month the home's `대신 {M}월 →` already recommends.
 *   · week rank — inside a month: the same grade → comfort → rainy days order the
 *     clearest-week picker (`clearestWeekInMonth`) uses. The first row is the week
 *     the screen opens when the month is chosen.
 */

const COLD_HI = 5;
const HOT_HI = 35.5;

export type MonthRankRow = {
  /** 0–11 */
  m: number;
  rain: number;
  mm: number;
  tmax: number;
  tmin: number;
  score: number;
  tone: Tone;
  /** 1–12 among the year's months (guarded months first) */
  rank: number;
  /** the clearest week starting in this month (1–52) */
  week: number;
  /** inside the 5°C–35.5°C guard */
  guarded: boolean;
};

export type WeekRankRow = {
  /** 1–52 */
  w: number;
  /** 1–5 week of the month */
  k: number;
  rainy: number;
  rain: number;
  mm: number;
  tmax: number;
  tmin: number;
  score: number;
  tone: Tone;
  /** 1–5 among the weeks of the month */
  rank: number;
};

type RawMonth = {
  m: number;
  rain: number;
  mm: number;
  tmax: number;
  tmin: number;
  score: number;
};

function rawMonths(city: City): RawMonth[] {
  const acc = Array.from({ length: 12 }, (_, m) => ({ m, rain: 0, mm: 0, tmax: 0, tmin: 0, score: 0, n: 0 }));
  for (let w = 1; w <= 52; w += 1) {
    const k = city.weeks[w - 1];
    if (!k) continue;
    const m = monthIndex(w, TIMING_YEAR);
    const row = acc[m];
    row.rain += k.rain;
    row.mm += k.mm;
    row.tmax += k.tmax;
    row.tmin += k.tmin;
    row.score += k.score;
    row.n += 1;
  }
  return acc.map((r) => ({
    m: r.m,
    rain: r.n ? r.rain / r.n : 0,
    mm: r.n ? r.mm / r.n : 0,
    tmax: r.n ? r.tmax / r.n : 0,
    tmin: r.n ? r.tmin / r.n : 0,
    score: r.n ? r.score / r.n : 0,
  }));
}

/** the weeks starting inside month m (0–11), in calendar order */
export function weeksOfMonth(city: City, m: number): number[] {
  const out: number[] = [];
  for (let w = 1; w <= 52; w += 1) if (monthIndex(w, TIMING_YEAR) === m) out.push(w);
  return out;
}

/** 8/23–29 · Aug 23–29 — the compact calendar range of one week */
export function weekRangeCompact(w: number, lang: "ko" | "en"): string {
  const s = weekStart(w, TIMING_YEAR);
  const e = weekEnd(w, TIMING_YEAR);
  const sm = s.getUTCMonth() + 1;
  const sd = s.getUTCDate();
  const em = e.getUTCMonth() + 1;
  const ed = e.getUTCDate();
  if (lang === "ko") return sm === em ? `${sm}/${sd}–${ed}` : `${sm}/${sd}–${em}/${ed}`;
  return sm === em
    ? `${MONTHS_EN[sm - 1]} ${sd}–${ed}`
    : `${MONTHS_EN[sm - 1]} ${sd} – ${MONTHS_EN[em - 1]} ${ed}`;
}

function weekOrder(a: WeekRankRow, b: WeekRankRow): number {
  return b.rank - a.rank || b.score - a.score || a.rain - b.rain || a.mm - b.mm || a.w - b.w;
}

/** the weeks of one month, clearest first (rank 1 = the week the month opens on) */
export function weekRanking(city: City, m: number): WeekRankRow[] {
  const rows: WeekRankRow[] = weeksOfMonth(city, m).map((w) => {
    const k = city.weeks[w - 1];
    const band = gradeOf(k.rain, k.mm, k.tmax);
    const rank = band.tone === "ideal" ? 3 : band.tone === "clear" ? 2 : band.tone === "mixed" ? 1 : 0;
    return {
      w,
      k: weekOfMonth(w, TIMING_YEAR),
      rainy: k.rain,
      rain: k.rain,
      mm: k.mm,
      tmax: k.tmax,
      tmin: k.tmin,
      score: k.score,
      tone: band.tone,
      rank,
    };
  });
  rows.sort(weekOrder);
  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}

/** the 12 months, best to worst */
export function monthRanking(city: City): MonthRankRow[] {
  const raw = rawMonths(city);
  const rows = raw.map((r) => {
    const guarded = r.tmax >= COLD_HI && r.tmax < HOT_HI;
    return { ...r, guarded, tone: gradeOf(r.rain, r.mm, r.tmax).tone };
  });
  rows.sort(
    (a, b) =>
      Number(b.guarded) - Number(a.guarded) ||
      a.rain - b.rain ||
      a.mm - b.mm ||
      b.score - a.score ||
      a.m - b.m
  );
  return rows.map((r, i) => {
    const weeks = weekRanking(city, r.m);
    return {
      ...r,
      rank: i + 1,
      week: weeks[0]?.w ?? weeksOfMonth(city, r.m)[0] ?? 1,
    };
  });
}

/** one month's row by index (0–11) */
export function monthRowOf(ranking: MonthRankRow[], m: number): MonthRankRow | undefined {
  return ranking.find((r) => r.m === m);
}

/** the clearest week of a month — the first row of its week ranking */
export function clearestWeekOfMonth(city: City, m: number): number {
  return weekRanking(city, m)[0]?.w ?? weeksOfMonth(city, m)[0] ?? 1;
}

export function monthNameOf(m: number, lang: "ko" | "en"): string {
  return lang === "ko" ? MONTHS_KO[m] : MONTHS_EN[m];
}
