import type { City, Lang, Unit } from "./types";
import { cityConclusion } from "./conclusion";
import { tempValue } from "./origin";
import { MONTHS_EN, MONTHS_KO } from "./format";
import { withJosa } from "./v3";

/**
 * '실질 판단 근거' — one or two sentences a reader cannot get from the chart alone.
 *
 * The 12-month bars and the 52-week overlay show the numbers; they do not say why a
 * dry month still scores low, how far apart the wettest and driest months really are,
 * or which of two cities wins on rain while losing on warmth. Every sentence here is
 * derived from the same 10-year weekly normals (`data/weekly.json` — `rain`, `tmax`,
 * `rh`, `score`), computed synchronously so the first HTML byte carries it.
 *
 * Nothing is hard-coded per city and nothing is forced: each rule has a threshold, and
 * when no rule matches the function returns `[]` so the screen stays quiet
 * (239 cities: rule 1 fires for 77, rule 2 for 86, and 106 of them print nothing).
 *
 * Rules — city screen (`cityInsights`)
 *   1. dry but low-scoring months: a month that keeps the rain low (≤ 1.5 days/wk) yet
 *      scores 10+ points below the year's best because of heat (highs ≥ 32 °C), cold
 *      (highs ≤ 10 °C) or humidity (RH ≥ 75 %) — the answer to "비가 적은데 왜 순위가 낮지?"
 *   2. the monthly rain gap: wettest month ≥ 2.0 days/wk and at least 3× the driest
 *      month (denominator floored at 0.2 days/wk; a ratio past 20× is printed as
 *      "약 20배 이상" / "over 20×" so a near-zero month cannot blow the number up)
 *
 * Rules — compare screen (`compareInsights`, for the week on screen)
 *   1. trade-off: the city with less rain (≤ 1.5 days/wk) is not the warm city
 *      (the other is ≥ 2.0 rainy days/wk and at least 8 °C warmer)
 *   2. the two cities' best seasons do not overlap — reusing `cityConclusion()` word
 *      for word, so the span can never disagree with the city page or the compare card
 *
 * Korean particles go through `withJosa()` (`lib/v3.ts`), the same helper every other
 * sentence on the site uses.
 */

export type MonthStat = {
  /** 0–11 (January = 0) */
  m: number;
  /** mean rainy days per week across the month's weeks */
  rain: number;
  /** mean daytime high (°C) */
  tmax: number;
  /** mean relative humidity (%) */
  rh: number;
  /** mean weather score (0–100) */
  score: number;
};

const MONTHLY = new Map<string, MonthStat[]>();

/**
 * The 52 weekly cells folded into the 12 calendar months the minibar draws:
 * week `w` belongs to month `floor((w - 1) * 12 / 52)` (weeks 1–5 → January, …).
 * Memoised per city like `timingOf` / `cityConclusion`, so the 239-city build pays
 * for each month table once.
 */
export function monthlyStats(city: City): MonthStat[] {
  const hit = MONTHLY.get(city.slug);
  if (hit) return hit;
  const acc = Array.from({ length: 12 }, () => ({ rain: 0, tmax: 0, rh: 0, score: 0, n: 0 }));
  for (const wk of city.weeks) {
    const i = Math.min(11, Math.max(0, Math.floor(((wk.w - 1) * 12) / 52)));
    const cell = acc[i];
    cell.rain += wk.rain;
    cell.tmax += wk.tmax;
    cell.rh += wk.rh;
    cell.score += wk.score;
    cell.n += 1;
  }
  const out: MonthStat[] = acc.map((c, m) => ({
    m,
    rain: c.n ? c.rain / c.n : 0,
    tmax: c.n ? c.tmax / c.n : 0,
    rh: c.n ? c.rh / c.n : 0,
    score: c.n ? c.score / c.n : 0,
  }));
  MONTHLY.set(city.slug, out);
  return out;
}

/* ---------------------------------------------------------------- helpers */

/** one decimal, the way every rain figure on the site reads: 0.8 · 4.3 */
function n1(x: number): string {
  return (Math.round(x * 10) / 10).toFixed(1);
}
/** a month that barely rains still reads "0.1", never the broken-looking "0.0일" */
function rainTenth(x: number): string {
  return Math.max(0.1, Math.round(x * 10) / 10).toFixed(1);
}

function mean(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

/** a run of months as the screen names it: 3~4월 · 12~1월 (a run may wrap New Year) */
function koMonthRun(run: MonthStat[]): string {
  const first = run[0].m + 1;
  const last = run[run.length - 1].m + 1;
  return run.length === 1 ? `${first}월` : `${first}~${last}월`;
}

/** Mar–Apr · Dec–Jan · Sep */
function enMonthRun(run: MonthStat[]): string {
  const first = MONTHS_EN[run[0].m];
  const last = MONTHS_EN[run[run.length - 1].m];
  return run.length === 1 ? first : `${first}–${last}`;
}

/**
 * The best stretch of the year for the "…보다 날씨 점수가 낮아요" half of rule 1: the
 * best month and its neighbours that stay within 5 points of it, wrapping New Year
 * (Bangkok's Dec 92 + Jan 90 → "12~1월"). A city with a flat top (more than three
 * months) names just its best month instead of a vague half-year range.
 */
function topRun(months: MonthStat[], best: MonthStat): MonthStat[] {
  const ok = (x: MonthStat) => x.score >= best.score - 5;
  const picked = new Set<number>([best.m]);
  for (const dir of [1, -1]) {
    for (let step = 1; step < 12; step++) {
      const j = (best.m + dir * step + 12) % 12;
      if (!ok(months[j])) break;
      picked.add(j);
    }
  }
  if (picked.size > 3) return [best];
  // read the run forward from the month after the gap before it
  let start = best.m;
  for (let i = 0; i < 12 && picked.has((start - 1 + 12) % 12); i++) start = (start - 1 + 12) % 12;
  const run: MonthStat[] = [];
  for (let i = 0; i < 12 && run.length < picked.size; i++) {
    const j = (start + i) % 12;
    if (picked.has(j)) run.push(months[j]);
    else break;
  }
  return run.length ? run : [best];
}

/* ---------------------------------------------------------------- city screen */

/** dry (≤ 1.5 rainy days/wk) and 10+ points off the year's best, because of heat, cold or humidity */
function isDryButLow(x: MonthStat, best: MonthStat): boolean {
  return x.score <= best.score - 10 && x.rain <= 1.5 && (x.tmax >= 32 || x.tmax <= 10 || x.rh >= 75);
}

/**
 * The city screen's 1–2 data notes. Returns `[]` when neither rule matches, so
 * callers can render nothing at all.
 */
export function cityInsights(city: City, lang: Lang): string[] {
  const ko = lang === "ko";
  const months = monthlyStats(city);
  const out: string[] = [];

  const best = months.reduce((a, b) => (b.score > a.score || (b.score === a.score && b.rain < a.rain) ? b : a));

  /* ---- 1. dry but low-scoring months (heat · cold · humidity) ---- */
  const runs: MonthStat[][] = [];
  let cur: MonthStat[] = [];
  for (const m of months) {
    if (isDryButLow(m, best)) cur.push(m);
    else {
      if (cur.length) runs.push(cur);
      cur = [];
    }
  }
  if (cur.length) runs.push(cur);
  if (runs.length) {
    // the longest run; a tie goes to the one that scores lower (the bigger surprise)
    const avgScore = (r: MonthStat[]) => mean(r.map((x) => x.score));
    runs.sort((a, b) => b.length - a.length || avgScore(a) - avgScore(b));
    const run = runs[0];
    const rainLo = rainTenth(Math.min(...run.map((x) => x.rain)));
    const rainHi = rainTenth(Math.max(...run.map((x) => x.rain)));
    const runLabel = ko ? koMonthRun(run) : enMonthRun(run);
    const refRun = topRun(months, best);
    const ref = ko ? koMonthRun(refRun) : enMonthRun(refRun);
    const hot = run.filter((x) => x.tmax >= 32).length;
    const cold = run.filter((x) => x.tmax <= 10).length;
    const humid = run.filter((x) => x.rh >= 75).length;
    const driver = hot >= cold && hot >= humid ? "heat" : cold >= humid ? "cold" : "humid";
    if (ko) {
      const rainTxt = rainLo === rainHi ? `주 ${rainHi}일` : `주 ${rainLo}~${rainHi}일`;
      const cause =
        driver === "humid"
          ? `습도가 ${Math.round(mean(run.map((x) => x.rh)))}% 안팎으로 높아`
          : `낮 기온이 ${Math.round(mean(run.map((x) => x.tmax)))}°C 안팎이라`;
      out.push(`${withJosa(runLabel, "은", "는")} 비가 ${rainTxt}로 적지만, ${cause} ${ref}보다 날씨 점수가 낮아요.`);
    } else {
      const rainTxt = rainLo === rainHi ? `${rainHi} rainy days/wk` : `${rainLo}–${rainHi} rainy days/wk`;
      const hiC = Math.round(mean(run.map((x) => x.tmax)));
      const cause =
        driver === "humid"
          ? `humidity around ${Math.round(mean(run.map((x) => x.rh)))}% keeps the weather score below ${ref}`
          : `highs around ${hiC}°C (${Math.round(hiC * 1.8 + 32)}°F) keep the weather score below ${ref}`;
      out.push(`${runLabel} ${run.length === 1 ? "is" : "stays"} fairly dry (${rainTxt}), but ${cause}.`);
    }
  }

  /* ---- 2. the monthly rain gap (wettest month vs driest month) ---- */
  const wettest = months.reduce((a, b) => (b.rain > a.rain ? b : a));
  const driest = months.reduce((a, b) => (b.rain < a.rain ? b : a));
  // a month at 0.02 days/wk would turn any ratio into a headline: floor the denominator
  const floor = Math.max(driest.rain, 0.2);
  const ratio = wettest.rain / floor;
  if (wettest.rain >= 2.0 && ratio >= 3 && wettest.m !== driest.m) {
    const capped = ratio >= 20;
    if (ko) {
      const wName = MONTHS_KO[wettest.m];
      const dName = MONTHS_KO[driest.m];
      const gwa = withJosa(wName, "과", "와").slice(wName.length);
      const eun = withJosa(dName, "은", "는").slice(dName.length);
      const mult = capped ? "약 20배 이상" : `약 ${Math.round(ratio)}배`;
      out.push(`${wName}(주 ${n1(wettest.rain)}일)${gwa} ${dName}(주 ${n1(floor)}일)${eun} 비 오는 날이 ${mult} 차이 나요.`);
    } else {
      const mult = capped ? "over 20×" : `about ${Math.round(ratio)}×`;
      out.push(
        `${MONTHS_EN[wettest.m]} (${n1(wettest.rain)} rainy days/wk) sees ${mult} more rain days than ${MONTHS_EN[driest.m]} (${n1(floor)}/wk).`
      );
    }
  }

  return out.slice(0, 2);
}

/* ---------------------------------------------------------------- compare screen */

/** do two best-week windows (1..52, may wrap New Year) share a single week? */
function windowsOverlap(a: { a: number; b: number }, b: { a: number; b: number }): boolean {
  const lenA = ((a.b - a.a + 52) % 52) + 1;
  const lenB = ((b.b - b.a + 52) % 52) + 1;
  for (let i = 0; i < lenA; i++) {
    const w = ((a.a - 1 + i) % 52) + 1;
    if (((w - b.a + 52) % 52) < lenB) return true;
  }
  return false;
}

/**
 * The compare screen's 1–2 data notes for the week on screen. Returns `[]` when
 * neither rule matches.
 *
 * `unit` is the page's `useUnit()` value, so the temperatures print in °C or °F
 * exactly like every other figure on the compare screen.
 */
export function compareInsights(cityA: City, cityB: City, week: number, lang: Lang, unit: Unit): string[] {
  const ko = lang === "ko";
  const out: string[] = [];
  const w = Math.min(52, Math.max(1, Math.round(week)));
  const ka = cityA.weeks[w - 1];
  const kb = cityB.weeks[w - 1];
  if (!ka || !kb) return out;
  const nameA = ko ? cityA.ko : cityA.en;
  const nameB = ko ? cityB.ko : cityB.en;

  /* ---- 1. trade-off: less rain, or warmer — the two answers are different cities ---- */
  const aDrier = ka.rain < kb.rain;
  const aWarmer = ka.tmax > kb.tmax;
  if (ka.rain !== kb.rain && ka.tmax !== kb.tmax && aDrier !== aWarmer) {
    const drier = aDrier ? { name: nameA, k: ka } : { name: nameB, k: kb };
    const wetter = aDrier ? { name: nameB, k: kb } : { name: nameA, k: ka };
    const warmer = aWarmer ? { name: nameA, k: ka } : { name: nameB, k: kb };
    const cooler = aWarmer ? { name: nameB, k: kb } : { name: nameA, k: ka };
    const tempGap = warmer.k.tmax - cooler.k.tmax;
    if (drier.k.rain <= 1.5 && wetter.k.rain >= 2.0 && tempGap >= 8) {
      const dryRain = n1(drier.k.rain);
      const wetRain = n1(wetter.k.rain);
      const warmHi = tempValue(warmer.k.tmax, unit);
      const coolHi = tempValue(cooler.k.tmax, unit);
      if (ko) {
        const josa = withJosa(warmer.name, "이", "가").slice(warmer.name.length);
        out.push(
          `비 걱정을 줄이려면 ${drier.name}(주 ${dryRain}일 vs ${wetRain}일), 따뜻한 휴양 기온을 원하면 ${warmer.name}(낮 ${warmHi}° vs ${coolHi}°)${josa} 맞아요.`
        );
      } else {
        out.push(
          `${drier.name} gets less rain (${dryRain} vs ${wetRain} days/wk), while ${warmer.name} is far warmer (high ${warmHi}° vs ${coolHi}°).`
        );
      }
    }
  }

  /* ---- 2. the two cities peak in different seasons (same spans as the city page) ---- */
  const ca = cityConclusion(cityA, lang);
  const cb = cityConclusion(cityB, lang);
  if (!windowsOverlap(ca.window, cb.window)) {
    if (ko) {
      out.push(
        `두 도시의 최적기가 다르므로(${nameA} ${ca.span} / ${nameB} ${cb.span}), 일정이 유동적이라면 날짜에 맞춰 도시를 고르는 편이 유리해요.`
      );
    } else {
      out.push(
        `Their best seasons differ (${nameA}: ${ca.span} · ${nameB}: ${cb.span}), so pick the city around your travel dates if flexible.`
      );
    }
  }

  return out.slice(0, 2);
}
