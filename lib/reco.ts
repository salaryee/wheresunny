import { cityStyleOf, type CityStyle } from "./city-style";
import { toneOf, type Tone } from "./comfort";
import { fameOf } from "./fame";
import type { Lang } from "./types";

/**
 * The home recommendation score — 60 / 25 / 15 (2026-12-23).
 *
 * Pure (no dataset import): the server's tables (lib/holiday-table.ts,
 * lib/vacation-table.ts) supply the candidates, and this module is what the browser
 * re-ranks them with, so the home's `다가오는 연휴` and `몇 월에 떠나세요?` sections
 * pick places for the same reasons everywhere.
 *
 *   · 날씨 60%  — W = clear_score (0–100). A holiday week's own score; a month's
 *                 weekly average (one decimal).
 *   · 인기·접근성 25% — P = 0.5 · fame_norm + 0.5 · access
 *       fame_norm = clamp(((fame − 1.0) / 2.0) · 100, 0, 100)   (4단계 티어 S100·A65·B30·C0, lib/fame.ts)
 *       — 언어별(KO/EN) 티어를 쓴다. 언어를 넘기지 않으면 KO.
 *       access    = great-circle distance from the departure → approximate flight
 *                   time h = 1 + km / 800; h ≤ 2 → 100, h ≥ 9.5 → 0, linear between
 *   · 유형 균형 15% — a slot quota, not a bonus: inside the top five at most three
 *                 places of the same style (city / resort, lib/city-style.ts).
 *                 A +15 bonus pulled three or four resorts in at once in September
 *                 and July; the quota only stops a 4–5 place sweep.
 *
 * total (0–100, same scale as clear_score) = (0.60 · W + 0.25 · P) / 0.85
 *
 * Qualification guard (required — without it a famous, close rainy city wins monsoon
 * weeks 24–27 and June): a place qualifies when the site grade is ☀️/🌤️
 * (comfort.ts toneOf: rain ≤ 1.5 & mm ≤ 25, or rain ≤ 2.5 & mm ≤ 50) AND W ≥ 60.
 * Qualified places are placed first in score order; only when fewer than five
 * qualify does the rest of the list fill behind them, in clear_score order. Rank 1 is
 * always a qualified place, and the type quota only looks at candidates with the same
 * qualification, so the weather guard always outranks the quota.
 *
 * The simulation behind the weights: notes/wheresunny-reco-weight-sim-2026-12-23/report.md
 */

/** weather share of the recommendation score */
export const RECO_WEIGHT_WEATHER = 0.6;
/** popularity + access share */
export const RECO_WEIGHT_POPULAR = 0.25;
/** style balance share (a slot quota over the top five, not a bonus) */
export const RECO_WEIGHT_BALANCE = 0.15;
/** the scored axes — the total is normalised by this so it reads on a 0–100 scale */
export const RECO_WEIGHT_TOTAL = RECO_WEIGHT_WEATHER + RECO_WEIGHT_POPULAR; // 0.85
/** how many places the guard + quota order (the ranking chart's five rows) */
export const RECO_TOP_N = 5;
/** at most this many places of one style inside the top five */
export const RECO_STYLE_CAP = 3;
/** W below this never qualifies as a recommendation */
export const RECO_MIN_WEATHER = 60;
/** fame tier → 0–100: C 1.0 = 0, B 1.6 = 30, A 2.3 = 65, S 3.0 = 100 */
export const RECO_FAME_MIN = 1.0;
export const RECO_FAME_SPAN = 2.0;
/** approximate flight time h = 1 + km / 800 — access is full inside 2 h, zero at 9.5 h */
export const RECO_CRUISE_KMH = 800;
export const RECO_ACCESS_FULL_H = 2;
export const RECO_ACCESS_ZERO_H = 9.5;

export type LatLon = { lat: number; lon: number };

const EARTH_KM = 6371;

/** great-circle distance in km */
export function haversineKm(a: LatLon, b: LatLon): number {
  const rad = Math.PI / 180;
  const p1 = a.lat * rad;
  const p2 = b.lat * rad;
  const dp = (b.lat - a.lat) * rad;
  const dl = (b.lon - a.lon) * rad;
  const x = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(x));
}

/** approximate direct-flight hours: great-circle km ÷ 800 km/h + 1 h take-off/landing */
export function flightHours(km: number): number {
  return 1 + km / RECO_CRUISE_KMH;
}

/** 0–100 access: full marks inside 2 h, zero from 9.5 h, linear between */
export function accessScore(km: number): number {
  const h = flightHours(km);
  if (h <= RECO_ACCESS_FULL_H) return 100;
  return Math.max(0, (100 * (RECO_ACCESS_ZERO_H - h)) / (RECO_ACCESS_ZERO_H - RECO_ACCESS_FULL_H));
}

/** fame tier (1.0–3.0) → 0–100 */
export function fameNorm(fame: number): number {
  return Math.max(0, Math.min(100, ((fame - RECO_FAME_MIN) / RECO_FAME_SPAN) * 100));
}

export type RecoInput = {
  slug: string;
  /** W — clear_score 0–100 (holiday week score; month weekly average) */
  weather: number;
  /** rainy days of the period (the grade's first axis) */
  rain: number;
  /** rain mm of the period (the grade's second axis) */
  mm: number;
} & LatLon;

export type RecoScore = {
  /** W, clear_score */
  weather: number;
  rain: number;
  mm: number;
  /** site grade of the period before the temperature guard (candidates already passed it) */
  tone: Tone;
  style: CityStyle;
  /** raw fame from the language's tier table (0 outside the table) */
  fame: number;
  fameNorm: number;
  /** great-circle km from the departure */
  km: number;
  /** approximate flight hours */
  hours: number;
  access: number;
  /** P = 0.5 · fameNorm + 0.5 · access */
  popularity: number;
  /** (0.60 · W + 0.25 · P) / 0.85 — 0–100 */
  total: number;
  /** ☀️/🌤️ AND W ≥ 60 */
  qualified: boolean;
};

/** score one candidate from a departure city — `lang` picks the KO or EN fame tier */
export function recoScore(input: RecoInput, origin: LatLon, lang: Lang = "ko"): RecoScore {
  const km = haversineKm(origin, input);
  const hours = flightHours(km);
  const access = accessScore(km);
  const fame = fameOf(input.slug, lang);
  const fn = fameNorm(fame);
  const popularity = 0.5 * fn + 0.5 * access;
  const total = (RECO_WEIGHT_WEATHER * input.weather + RECO_WEIGHT_POPULAR * popularity) / RECO_WEIGHT_TOTAL;
  const tone = toneOf(input.rain, input.mm);
  const qualified = (tone === "ideal" || tone === "clear") && input.weather >= RECO_MIN_WEATHER;
  return {
    weather: input.weather,
    rain: input.rain,
    mm: input.mm,
    tone,
    style: cityStyleOf(input.slug),
    fame,
    fameNorm: fn,
    km,
    hours,
    access,
    popularity,
    total,
    qualified,
  };
}

/** "normal" = placed by the score alone · "balance" = pulled in by the style quota */
export type RecoSlot = "normal" | "balance";

export type RecoCandidate<T> = { item: T; input: RecoInput };
export type RecoRanked<T> = { item: T; reco: RecoScore; slot: RecoSlot };

/** plain code-point order — the simulation's slug tie-break (locale-independent) */
function slugCmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** the scored part before normalisation (0.60 · W + 0.25 · P) — the simulation's B */
function axisScore(r: RecoScore): number {
  return RECO_WEIGHT_WEATHER * r.weather + RECO_WEIGHT_POPULAR * r.popularity;
}

/**
 * Order candidates for the home recommendation.
 *
 *  1. Qualification guard — candidates that are ☀️/🌤️ AND W ≥ 60 come first, highest
 *     axis score first (tie: fewer rainy days, less rain, slug). Everyone else
 *     follows in clear_score order, so a shortage is filled from the clearest down
 *     and rank 1 is always a qualified place.
 *  2. Style quota — walking that order, a place is skipped when its style already
 *     holds RECO_STYLE_CAP places in the top RECO_TOP_N and an unchosen candidate of
 *     the other style with the same qualification is still waiting. With no such
 *     candidate the quota lifts (the weather guard comes first).
 *  3. The rest follow in the guarded order.
 *
 * The first RECO_TOP_N entries are the ranked top five; `slot` marks the entries the
 * quota brought in.
 */
export function rankReco<T>(
  candidates: RecoCandidate<T>[],
  origin: LatLon,
  topN = RECO_TOP_N,
  lang: Lang = "ko"
): RecoRanked<T>[] {
  const scored = candidates.map((c) => ({
    item: c.item,
    slug: c.input.slug,
    reco: recoScore(c.input, origin, lang),
  }));
  const good = scored
    .filter((s) => s.reco.qualified)
    .sort(
      (a, b) =>
        axisScore(b.reco) - axisScore(a.reco) ||
        a.reco.rain - b.reco.rain ||
        a.reco.mm - b.reco.mm ||
        slugCmp(a.slug, b.slug)
    );
  const rest = scored
    .filter((s) => !s.reco.qualified)
    .sort(
      (a, b) =>
        b.reco.weather - a.reco.weather ||
        a.reco.rain - b.reco.rain ||
        a.reco.mm - b.reco.mm ||
        slugCmp(a.slug, b.slug)
    );
  const order = [...good, ...rest];

  const chosen: typeof order = [];
  const counts: Record<CityStyle, number> = { city: 0, resort: 0 };
  for (const s of order) {
    if (chosen.length >= topN) break;
    const t = s.reco.style;
    if (counts[t] >= RECO_STYLE_CAP) {
      const other: CityStyle = t === "city" ? "resort" : "city";
      const alt = order.some(
        (x) => x.reco.style === other && x.reco.qualified === s.reco.qualified && !chosen.includes(x)
      );
      if (alt) continue;
    }
    chosen.push(s);
    counts[t] += 1;
  }

  const baseSlugs = new Set(order.slice(0, topN).map((s) => s.slug));
  const out: RecoRanked<T>[] = [];
  for (const s of chosen) {
    out.push({ item: s.item, reco: s.reco, slot: baseSlugs.has(s.slug) ? "normal" : "balance" });
  }
  for (const s of order) {
    if (!chosen.includes(s)) out.push({ item: s.item, reco: s.reco, slot: "normal" });
  }
  return out;
}

/* ------------------------------------------------------------ reason tag (1 line) */

export type RecoReasonKind = "balance" | "nearPopular" | "nearby" | "popular" | "resort" | "flight" | "weather";

/** flight hours shown in the reason tag, one decimal (2.0 → 2) */
export function reasonHours(hours: number): string {
  return hours.toFixed(1).replace(/\.0$/, "");
}

/**
 * Why this place is in the list, in one short phrase — the second half of the
 * holiday row's reason tag (the first half is the weather fact: rainy days or 맑음).
 *
 * Every phrase is a real condition of the pick, never an adjective the data does not
 * support: a nearby well-known name, a near place, a famous name, a resort, or the
 * flight time that the access axis actually counted. A quota slot says so, and a
 * place that only filled in because fewer than five qualified says its weather score.
 */
export function recoReasonKind(reco: RecoScore, slot: RecoSlot): RecoReasonKind {
  if (!reco.qualified) return "weather";
  if (slot === "balance") return "balance";
  if (reco.hours <= 3 && reco.fame >= 2.3) return "nearPopular";
  if (reco.hours <= 3) return "nearby";
  if (reco.fame >= 3.0) return "popular";
  if (reco.style === "resort") return "resort";
  return "flight";
}
