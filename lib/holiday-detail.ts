import krJson from "@/public/data/holidays/KR.json";
import usJson from "@/public/data/holidays/US.json";
import { CITIES } from "./data";
import { gradeRank, type Tone } from "./comfort";
import {
  holidayChipsFromFile,
  holidayLines,
  nearRegionsFor,
  weeksOfSpan,
  type HolidayChip,
  type HolidayOption,
} from "./holiday-picks";
import type { HolidayFile } from "./holidays";
import { recoScore } from "./reco";
import type { Lang } from "./types";

/**
 * v10 연휴 상세 (2026-12-24) — "이 연휴 기간에 여행가기 좋은 도시는 어디지?" 를
 * 239개 도시 전체에서 계산하는 서버 모듈.
 *
 * The home card only carries each region's top 10 per week (HOLIDAY_TOP). The detail
 * page answers with up to 20 places, so it reads the whole 239-city dataset here on
 * the server instead of the compact table:
 *
 *   · span weather — a 5–9 day break that crosses weeks (w06 + w07) uses the MEAN of
 *     every week its days touch (`weeksOfSpan`), the same averages of the same 52
 *     weekly cells every other screen draws;
 *   · qualification — the same 5°C–35.5°C guard and ☀️/🌤️ & W ≥ 60 guard as the home
 *     ranking; qualified places come first, then the clearest of the rest;
 *   · flight-share penalty — the round-trip flight hours as a share of the whole
 *     break (`2 × (1 + km / 800) ÷ (days × 24)`) is penalised: nothing up to 6 % of
 *     the break, then 2 points of the score per extra point of share, capped at 50 %.
 *     A break of 4 days or fewer also drops any place whose round-trip is 18 h or
 *     more — a 3-day weekend cannot justify a 9-hour flight each way;
 *   · departure — the reader's origin city (Seoul by default; changeable on the page).
 *     Its own region decides short-haul (`nearRegionsFor(origin.region)`), and the city
 *     itself and the rest of its country are never recommended.
 *
 * Server-only: it reads the 239-city dataset and the holiday files.
 */

const COLD_GUARD = 5;
const HOT_GUARD = 35.5;
/** the share of a break a round trip may use before the score is reduced (6 %) */
export const FLIGHT_SHARE_FREE = 0.06;
/** score points lost per extra point of flight share (capped) */
export const FLIGHT_SHARE_SLOPE = 2.0;
export const FLIGHT_SHARE_PENALTY_CAP = 0.5;
/** a 4-day-or-shorter break drops places with a round trip of 18 h or more */
export const SHORT_BREAK_MAX_RT_HOURS = 18;

export type HolidayDetailPick = {
  slug: string;
  /** index into the city index the page carries */
  idx: number;
  rain: number;
  mm: number;
  tmax: number;
  tmin: number;
  rh: number;
  /** W — the span's mean clear_score (0–100) */
  weather: number;
  /** the final score after the flight-share penalty (0–100, one decimal) */
  score: number;
  /** the 60/25/15 score before the penalty */
  baseScore: number;
  /** one-way flight hours (great-circle km ÷ 800 + 1) */
  hours: number;
  /** round-trip flight hours (2 × one-way) */
  roundtripHours: number;
  /** round-trip hours ÷ the whole break's hours, percent */
  sharePct: number;
  /** the share of the score removed by the flight-share penalty, percent */
  penaltyPct: number;
  tone: Tone;
  style: "city" | "resort";
  qualified: boolean;
  near: boolean;
  /** the clearest week among the weeks this break touches (1–52) */
  week: number;
  /** the weeks this break's days touch (1–52) */
  weeks: number[];
};

export type HolidayDetailOption = {
  key: string;
  leaveDays: number;
  days: number;
  start: string;
  end: string;
  span: string;
  pill: string;
  detail: string;
  title?: string;
  weeks: number[];
};

export type HolidayDetailData = {
  key: string;
  label: string;
  name: string;
  breakName: string;
  week: number;
  options: HolidayDetailOption[];
};

function holidayFileFor(lang: Lang): HolidayFile {
  return (lang === "ko" ? krJson : usJson) as unknown as HolidayFile;
}

/** every holiday chip in the next 12 months for the language's home holiday file */
export function holidayChipsOf(lang: Lang, now: Date = new Date()): HolidayChip[] {
  return holidayChipsFromFile(holidayFileFor(lang), lang, now);
}

export function holidayChipOf(key: string, lang: Lang, now: Date = new Date()): HolidayChip | null {
  return holidayChipsOf(lang, now).find((c) => c.key === key) ?? null;
}

/** the serialisable shape the detail page and API hand to the browser */
export function detailOptionsOf(chip: HolidayChip): HolidayDetailOption[] {
  return (chip.options ?? []).map((o) => ({
    key: o.key,
    leaveDays: o.leaveDays,
    days: o.days,
    start: o.start,
    end: o.end,
    span: o.span,
    pill: o.pill,
    detail: o.detail,
    title: o.title,
    weeks: weeksOfSpan(o.start, o.end),
  }));
}

export function detailDataOf(chip: HolidayChip): HolidayDetailData {
  return {
    key: chip.key,
    label: chip.label,
    name: chip.name,
    breakName: chip.breakName ?? chip.label,
    week: chip.week,
    options: detailOptionsOf(chip),
  };
}

/** pick the option the page asks for: by option key, then leave days, then the first */
export function pickOptionOf(options: HolidayOption[], want?: { optKey?: string | null; leaveDays?: number | null }): HolidayOption | null {
  if (!options.length) return null;
  if (want?.optKey) {
    const hit = options.find((o) => o.key === want.optKey);
    if (hit) return hit;
  }
  if (want?.leaveDays !== null && want?.leaveDays !== undefined) {
    const hit = options.find((o) => o.leaveDays === want.leaveDays);
    if (hit) return hit;
  }
  return options[0];
}

type SpanWeather = {
  rain: number;
  mm: number;
  tmax: number;
  tmin: number;
  rh: number;
  score: number;
  bestWeek: number;
};

/** the mean of the weeks a break touches — null if the city has no cell for any of them */
function spanWeather(city: (typeof CITIES)[number], weeks: number[]): SpanWeather | null {
  const cells = weeks.map((w) => city.weeks[w - 1]).filter(Boolean);
  if (!cells.length) return null;
  const avg = (pick: (k: (typeof cells)[number]) => number) => cells.reduce((s, k) => s + pick(k), 0) / cells.length;
  let bestW = weeks[0];
  let bestRank = -1;
  let bestScore = -1;
  for (const w of weeks) {
    const k = city.weeks[w - 1];
    if (!k) continue;
    const gr = gradeRank(k.rain, k.mm, k.tmax);
    if (gr > bestRank || (gr === bestRank && k.score > bestScore)) {
      bestRank = gr;
      bestScore = k.score;
      bestW = w;
    }
  }
  return {
    rain: avg((k) => k.rain),
    mm: avg((k) => k.mm),
    tmax: avg((k) => k.tmax),
    tmin: avg((k) => k.tmin),
    rh: avg((k) => k.rh),
    score: avg((k) => k.score),
    bestWeek: bestW,
  };
}

/**
 * The up-to-20 places for one break option from one departure city.
 * Sorted: qualified first (☀️/🌤️ and W ≥ 60), by the penalised score; then the rest
 * in clear_score order.
 */
export function computeHolidayPicks(
  chip: HolidayChip,
  option: HolidayOption,
  fromSlug: string,
  lang: Lang,
  limit = 20
): HolidayDetailPick[] {
  const originIdx = CITIES.findIndex((c) => c.slug === fromSlug);
  const origin = originIdx >= 0 ? CITIES[originIdx] : CITIES.find((c) => c.slug === (lang === "ko" ? "seoul" : "new-york"));
  if (!origin) return [];
  const originLL = { lat: origin.lat, lon: origin.lon };
  const nearRegions = new Set(nearRegionsFor(origin.region, "en"));
  const weeks = weeksOfSpan(option.start, option.end);
  if (!weeks.length) return [];
  const days = Math.max(1, option.days);

  type Scored = {
    city: (typeof CITIES)[number];
    idx: number;
    weather: SpanWeather;
    reco: ReturnType<typeof recoScore>;
    score: number;
    hours: number;
    roundtripHours: number;
    sharePct: number;
    penaltyPct: number;
    near: boolean;
    week: number;
  };
  const rows: Scored[] = [];

  CITIES.forEach((c, i) => {
    if (c.slug === origin.slug || c.cc === origin.cc) return;
    const w = spanWeather(c, weeks);
    if (!w) return;
    if (w.tmax < COLD_GUARD || w.tmax >= HOT_GUARD) return;
    const weather = Math.max(0, Math.min(100, Math.round(w.score * 10) / 10));
    const reco = recoScore(
      { slug: c.slug, weather, rain: w.rain, mm: w.mm, lat: c.lat, lon: c.lon },
      originLL,
      lang
    );
    // 2 × (1 + km / 800) hours of flying against the whole break's hours
    const roundtripHours = Math.round(reco.hours * 2 * 10) / 10;
    if (days <= 4 && roundtripHours >= SHORT_BREAK_MAX_RT_HOURS) return;
    const share = roundtripHours / (days * 24);
    const penalty = Math.min(FLIGHT_SHARE_PENALTY_CAP, Math.max(0, share - FLIGHT_SHARE_FREE) * FLIGHT_SHARE_SLOPE);
    rows.push({
      city: c,
      idx: i,
      weather: w,
      reco,
      score: reco.total * (1 - penalty),
      hours: reco.hours,
      roundtripHours,
      sharePct: Math.round(share * 100),
      penaltyPct: Math.round(penalty * 100),
      near: nearRegions.has(c.region),
      week: w.bestWeek,
    });
  });

  rows.sort((a, b) => {
    if (a.reco.qualified !== b.reco.qualified) return a.reco.qualified ? -1 : 1;
    if (a.reco.qualified) {
      return (
        b.score - a.score ||
        a.weather.rain - b.weather.rain ||
        a.weather.mm - b.weather.mm ||
        (a.city.slug < b.city.slug ? -1 : a.city.slug > b.city.slug ? 1 : 0)
      );
    }
    return (
      b.weather.score - a.weather.score ||
      a.weather.rain - b.weather.rain ||
      a.weather.mm - b.weather.mm ||
      (a.city.slug < b.city.slug ? -1 : a.city.slug > b.city.slug ? 1 : 0)
    );
  });

  return rows.slice(0, limit).map((r) => ({
    slug: r.city.slug,
    idx: r.idx,
    rain: Math.round(r.weather.rain * 10) / 10,
    mm: Math.round(r.weather.mm * 10) / 10,
    tmax: Math.round(r.weather.tmax * 10) / 10,
    tmin: Math.round(r.weather.tmin * 10) / 10,
    rh: Math.round(r.weather.rh),
    weather: Math.round(r.weather.score * 10) / 10,
    score: Math.round(r.score * 10) / 10,
    baseScore: Math.round(r.reco.total * 10) / 10,
    hours: Math.round(r.hours * 10) / 10,
    roundtripHours: r.roundtripHours,
    sharePct: r.sharePct,
    penaltyPct: r.penaltyPct,
    tone: r.reco.tone,
    style: r.reco.style,
    qualified: r.reco.qualified,
    near: r.near,
    week: r.week,
    weeks,
  }));
}

/**
 * v10.1 (2026-12-24) 홈 미리보기용 1위 — the home card's right-hand `1위` for every
 * line of every break, computed by the SAME function the detail page uses
 * (`computeHolidayPicks`: 239 cities, the mean of the weeks the window touches, the
 * round-trip flight-share penalty). Before this the home read the compact weekly
 * table (`pickHolidayCitiesSpan`), which ranked the pool differently and could name
 * another city (설 연휴 9일: 방콕 on the home vs 치앙마이 on the detail page).
 *
 * Key: `${chip.key}|${line.leaveDays}` — the exact `?leave=` the line's link opens
 * on the detail page, so the preview and the page it leads to cannot disagree.
 * Returns slug only; the card looks the city up in its own index.
 */
export function computeHolidayTops(chips: HolidayChip[], fromSlug: string, lang: Lang): Record<string, string> {
  const out: Record<string, string> = {};
  for (const chip of chips) {
    for (const line of holidayLines(chip)) {
      if (!line.option) continue;
      const top = computeHolidayPicks(chip, line.option, fromSlug, lang, 1)[0];
      if (top) out[`${chip.key}|${line.leaveDays}`] = top.slug;
    }
  }
  return out;
}
