import type { Badge, City } from "./types";
import { sunnyDays } from "./format";
import { gradeRank } from "./comfort";

/** A two-week travel window (two consecutive weeks, wrapping 52 → 1). */
export type Win = {
  a: number;
  b: number;
  score: number;
  rain: number;
  mm: number;
  tmax: number;
  tmin: number;
  rh: number;
  sunny: number;
  badge: Badge;
};

function wstat(city: City, a: number, b: number): Win {
  const ka = city.weeks[a - 1];
  const kb = city.weeks[b - 1];
  return {
    a,
    b,
    score: Math.round((ka.score + kb.score) / 2),
    rain: (ka.rain + kb.rain) / 2,
    mm: (ka.mm + kb.mm) / 2,
    tmax: (ka.tmax + kb.tmax) / 2,
    tmin: (ka.tmin + kb.tmin) / 2,
    rh: (ka.rh + kb.rh) / 2,
    sunny: sunnyDays([ka.beads, kb.beads]),
    badge: ka.badge,
  };
}

function overlap(x: { a: number; b: number }, y: { a: number; b: number }): boolean {
  return new Set([x.a, x.b, y.a, y.b]).size < 4;
}

/**
 * Three answers to "when should I go?":
 *  · peak — the city's own clearest two-week window (precomputed at build time)
 *  · alt  — the clearest shoulder window that does not overlap the peak
 *  · wet  — the two wettest weeks of the year, on the same rainy-day scale the grid draws;
 *           the weather fit only breaks ties (a cold dry week is no longer "the rainy week")
 */
export function bestPlan(city: City): { peak: Win; alt: Win; wet: Win } {
  const [pa, pb] = city.best[0];
  const peak = wstat(city, pa, pb);
  peak.score = city.best[0][2];

  const windows: Win[] = [];
  for (let a = 1; a <= 52; a++) windows.push(wstat(city, a, a === 52 ? 1 : a + 1));

  // the wettest stretch, read off the same two-axis grade the 52-week grid draws
  const byScore = [...windows].sort((x, y) => x.score - y.score || y.rain - x.rain);
  const wet = [...windows].sort(
    (x, y) =>
      gradeRank(x.rain, x.mm, x.tmax) - gradeRank(y.rain, y.mm, y.tmax) ||
      y.mm - x.mm ||
      y.rain - x.rain
  )[0];

  // the alternative: a Clear & Shoulder window before/after the peak
  const shoulder = windows
    .filter((w) => w.badge === "s" && !overlap(w, peak))
    .sort((x, y) => y.score - x.score || x.a - y.a);
  let alt = shoulder.find((w) => w.score >= peak.score - 12 && !overlap(w, wet));
  if (!alt) alt = shoulder[0];
  if (!alt) alt = byScore.find((w) => !overlap(w, peak)) ?? byScore[1] ?? peak;
  if (overlap(alt, wet) && alt !== peak) {
    const next = byScore.find((w) => !overlap(w, peak) && !overlap(w, wet));
    if (next) alt = next;
  }

  return { peak, alt, wet };
}

/** the next/previous nearby week that is meaningfully clearer, for the "when it rains less" nudge */
export type BetterWeek = {
  w: number;
  dir: "before" | "after";
  score: number;
  rain: number;
  mm: number;
  tmax: number;
  tmin: number;
  scoreDiff: number;
};

export function betterWeek(city: City, w: number): BetterWeek | null {
  const cur = city.weeks[w - 1];
  const curRank = gradeRank(cur.rain, cur.mm, cur.tmax);
  let best: BetterWeek | null = null;
  for (let d = 1; d <= 4; d++) {
    for (const dir of ["before", "after"] as const) {
      const n = dir === "before" ? ((w - d - 1 + 52) % 52) + 1 : ((w + d - 1) % 52) + 1;
      const k = city.weeks[n - 1];
      const scoreDiff = k.score - cur.score;
      if (scoreDiff < 2) continue;
      // never nudge into a week the grid grades wetter, whatever its comfort score
      if (gradeRank(k.rain, k.mm, k.tmax) < curRank) continue;
      if (k.rain > cur.rain + 0.4 && k.mm > cur.mm + 10) continue;
      const rank = scoreDiff * 2 - k.rain;
      if (!best || rank > best.scoreDiff * 2 - best.rain) {
        best = { w: n, dir, score: k.score, rain: k.rain, mm: k.mm, tmax: k.tmax, tmin: k.tmin, scoreDiff };
      }
    }
  }
  return best;
}

/** the peak/shoulder weeks as heatmap markers */
export function windowWeeks(...wins: (Win | undefined)[]): number[] {
  const out: number[] = [];
  for (const win of wins) {
    if (!win) continue;
    if (!out.includes((win.a - 1 + 52) % 52 + 1)) out.push(win.a);
    if (!out.includes((win.b - 1 + 52) % 52 + 1)) out.push(win.b);
  }
  return out;
}
