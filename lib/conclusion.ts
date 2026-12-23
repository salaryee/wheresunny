import type { City, Lang } from "./types";
import { timingOf } from "./timing";
import { runLabel } from "./timing-words";
import { gradeOf } from "./comfort";
import { withJosa } from "./v3";

/**
 * The three-second answer at the top of a city page.
 *
 * A traveller who lands on `/city/cancun` is asking one question — "when should I go,
 * and what happens if I don't?" — and the 52-week chart answers it only for someone who
 * already reads charts. This module turns the same 52 measured weeks into two sentences
 * and two measured figures, computed synchronously so the first HTML byte carries them.
 *
 * Three shapes, because "when is it dry?" is not the same question everywhere:
 *
 *   seasonal  — the year has a dry run and a wet run (Cancún, Bangkok, Bali). The answer
 *               is the dry run, plus the last dry week before the rain returns — the one
 *               fact a reader needs to avoid booking one week too late.
 *   temperate — rain barely decides the trip; temperature does (Paris, Tokyo, Seoul).
 *               The answer is the warmest pleasant run, and the rain is reported as the
 *               thing it actually is: flat, or clustered in one season to avoid.
 *   arid      — it is dry all year (Dubai, Cairo, Lima). The answer is that there is no
 *               rain window to plan around, plus the heat peak when one exists.
 *
 * Everything is a 10-year weekly normal from `data/weekly.json`; nothing here estimates.
 */

export type ConclusionKind = "seasonal" | "temperate" | "arid";

/** one cell of the year's mini timeline: gold best window, gray ordinary, blue rainy */
export type ConclusionTimelineTone = "best" | "mid" | "wet";

export type CityConclusion = {
  kind: ConclusionKind;
  /** the 3-second sentence: when to go */
  headline: string;
  /** the turning point: where the weather changes, or what the second factor is */
  turning: string;
  /** measured rainy days a week in that window — badge 1 */
  rainyDays: number;
  /** measured daytime high (°C) in that window — badge 2, formatted by `unitOf` */
  highC: number;
  /** every period label the sentence prints, so `verify_josa.mjs` can check its particle */
  labels: string[];
  /** the best stretch the short answer names, weeks 1..52 (may wrap New Year) — the gold band */
  window: { a: number; b: number };
  /** that window as the screen prints it: `12월 4주 ~ 1월 3주` · `Dec W4 – Jan W3` */
  span: string;
  /** the short phrase beside the span: `가장 맑아요` · `best time` */
  short: string;
  /** one tone per week (index 0 = week 1) for the mini year timeline (v3 visual) */
  timeline: ConclusionTimelineTone[];
};

/**
 * The 52-week mini timeline: the best window is gold, a wet-grade week (🌧️, the same
 * grade the week badge shows) is blue, everything else is ordinary gray. The window
 * wins over a single wet week inside it so the gold band always matches the headline.
 */
function timelineOf(city: City, a: number, b: number): ConclusionTimelineTone[] {
  const len = ((b - a + 52) % 52) + 1;
  return city.weeks.map((k) => {
    const offset = (k.w - a + 52) % 52;
    if (offset < len) return "best";
    if (gradeOf(k.rain, k.mm, k.tmax).tone === "wet") return "wet";
    return "mid";
  });
}

/* ---------------------------------------------------------------- thresholds */

/** below ~one rainy day a week all year, rain is not the trip's question */
const ARID_MEAN = 0.9;
/** …and the wettest week of such a city stays under two days, or it is not arid */
const ARID_MAX = 2.0;
/** a daytime-high swing this wide is a four-season city (Seoul 29°, New York 23°) */
const FOUR_SEASON_HI = 15;
/** a pleasant window is a month to three and a half months — never a single fortnight */
const PLEASANT_MIN_WEEKS = 4;
const PLEASANT_MAX_WEEKS = 14;
/** the daytime high a traveller calls pleasant, and how fast comfort falls away from it */
const PLEASANT_C = 22;
const PLEASANT_SPREAD_C = 9;
/** a week is "hot" from here, and a week of it is worth warning about */
const HOT_C = 33;

/* ---------------------------------------------------------------- helpers */

type Run = { a: number; b: number; len: number; rain: number; hi: number; lo: number };

function weeksOf(city: City, a: number, len: number) {
  const out = [];
  for (let i = 0; i < len; i++) out.push(city.weeks[(a - 1 + i) % 52]);
  return out;
}

function mean(xs: number[]): number {
  return xs.reduce((x, y) => x + y, 0) / xs.length;
}

function runOf(city: City, a: number, len: number): Run {
  const ks = weeksOf(city, a, len);
  return {
    a,
    b: ((a - 1 + len - 1) % 52) + 1,
    len,
    rain: mean(ks.map((k) => k.rain)),
    hi: mean(ks.map((k) => k.tmax)),
    lo: mean(ks.map((k) => k.tmin)),
  };
}

/** the year's shape in five numbers, memoised per city like `timingOf` */
type Profile = {
  meanRain: number;
  maxRain: number;
  minRain: number;
  hiMin: number;
  hiMax: number;
};

const PROFILE = new Map<string, Profile>();

function profileOf(city: City): Profile {
  const hit = PROFILE.get(city.slug);
  if (hit) return hit;
  const rain = city.weeks.map((k) => k.rain);
  const hi = city.weeks.map((k) => k.tmax);
  const out: Profile = {
    meanRain: mean(rain),
    maxRain: Math.max(...rain),
    minRain: Math.min(...rain),
    hiMin: Math.min(...hi),
    hiMax: Math.max(...hi),
  };
  PROFILE.set(city.slug, out);
  return out;
}

function kindOf(city: City, p: Profile): ConclusionKind {
  if (p.meanRain < ARID_MEAN && p.maxRain <= ARID_MAX) return "arid";
  if (p.hiMax - p.hiMin >= FOUR_SEASON_HI) return "temperate";
  return "seasonal";
}

/**
 * How good one week feels: a bell around 22 °C (the afternoon a walk is pleasant in),
 * discounted by rain — but only partly, because in a temperate city a rainy week is
 * still a warm week. This is deliberately not `k.score`, which is 60 % rain and would
 * answer "driest" to a question that is about "pleasant".
 */
function pleasantness(rain: number, tmax: number): number {
  const warm = Math.exp(-(((tmax - PLEASANT_C) / PLEASANT_SPREAD_C) ** 2));
  return warm * (1 - 0.35 * Math.min(1, rain / 3.5));
}

const PLEASANT = new Map<string, Run>();

/** the warmest pleasant stretch of 4–14 consecutive weeks, for a temperate city */
function pleasantRun(city: City): Run {
  const hit = PLEASANT.get(city.slug);
  if (hit) return hit;
  let best: Run | null = null;
  let bestScore = -Infinity;
  for (let len = PLEASANT_MIN_WEEKS; len <= PLEASANT_MAX_WEEKS; len++) {
    for (let a = 1; a <= 52; a++) {
      const ks = weeksOf(city, a, len);
      const score = mean(ks.map((k) => pleasantness(k.rain, k.tmax)));
      // a longer window wins a tie: two months answer the question better than one
      if (score > bestScore + 1e-9 || (Math.abs(score - bestScore) <= 1e-9 && (best === null || len > best.len))) {
        best = runOf(city, a, len);
        bestScore = score;
      }
    }
  }
  const out = best ?? runOf(city, 1, PLEASANT_MIN_WEEKS);
  PLEASANT.set(city.slug, out);
  return out;
}

/** the longest stretch of weeks whose daytime high reaches `hot`, if any */
function heatRun(city: City): Run | null {
  let best: Run | null = null;
  for (let a = 1; a <= 52; a++) {
    if (city.weeks[a - 1].tmax < HOT_C) continue;
    // start only at the rise, so one run is measured once and wraps the year correctly
    if (city.weeks[((a - 2 + 52) % 52)].tmax >= HOT_C) continue;
    let len = 0;
    while (len < 52 && city.weeks[(a - 1 + len) % 52].tmax >= HOT_C) len++;
    if (len >= 2 && (!best || len > best.len)) best = runOf(city, a, len);
  }
  return best;
}

/** the labeled run a sentence prints: `2월 3주 ~ 3월 2주` · `Feb W3 – Mar W2` */
function label(run: Run, lang: Lang): string {
  return runLabel(run.a, run.b, lang);
}

/** one week's name, for the "last chance" and "starts here" clauses */
function weekLabelOf(w: number, lang: Lang): string {
  return runLabel(w, w, lang);
}

/* ---------------------------------------------------------------- the wet season edge */

/**
 * The rainy season as the 52-week grid paints it: the longest run of consecutive
 * 🌧️ (wet-grade) weeks, wrapping New Year (Bali w48 → w14, Bangkok w19 → w43), when
 * it lasts three weeks or more. This is the boundary the 3-second answer needs — the
 * best 4–14-week dry window (`timing.dry`) is the *clearest* stretch inside a longer
 * dry season, so its last week is not "the last chance before the rains".
 */
type WetSeason = { a: number; len: number };

const WET_SEASON = new Map<string, WetSeason | null>();

function wetSeasonOf(city: City): WetSeason | null {
  if (WET_SEASON.has(city.slug)) return WET_SEASON.get(city.slug) ?? null;
  const wet = city.weeks.filter((k) => gradeOf(k.rain, k.mm, k.tmax).tone === "wet").map((k) => k.w);
  let best: WetSeason | null = null;
  if (wet.length === 52) {
    best = { a: 1, len: 52 };
  } else if (wet.length) {
    const set = new Set(wet);
    for (const a of wet) {
      if (set.has(((a - 2 + 52) % 52) + 1)) continue; // not the start of a run
      let len = 0;
      let w = a;
      while (set.has(w) && len < 52) {
        len += 1;
        w = (w % 52) + 1;
      }
      if (!best || len > best.len) best = { a, len };
    }
  }
  const out = best && best.len >= 3 ? best : null;
  WET_SEASON.set(city.slug, out);
  return out;
}

/** one decimal, the way the weekly cells read: 2.4 */
function n1(x: number): string {
  return (Math.round(x * 10) / 10).toFixed(1);
}

/* ---------------------------------------------------------------- the answer */

export function cityConclusion(city: City, lang: Lang): CityConclusion {
  const ko = lang === "ko";
  const p = profileOf(city);
  const kind = kindOf(city, p);
  const timing = timingOf(city);

  if (kind === "seasonal") {
    const dry = timing.dry;
    const wet = timing.wet;
    const span = label(dry, lang);
    const first = weekLabelOf(dry.a, lang);
    const last = weekLabelOf(dry.b, lang);
    // a run of 1.5 rainy days a week is the driest stretch of a tropical island, not a
    // dry season: the copy must not promise that the rain stops (Singapore, Taipei)
    const realDry = dry.rain < 1.5;
    const headline = realDry
      ? ko
        ? `${span}에 가는 게 가장 좋아요`
        : `Best time to go: ${first} to ${last}`
      : ko
        ? `${withJosa(span, "이", "가")} 1년 중 비가 가장 적어요`
        : `Driest stretch of the year: ${first} to ${last}`;

    // The turning sentence names where the rainy season really begins and ends —
    // the grain of the grid's own 🌧️ weeks — never the edge of the 4–14-week dry
    // window, which sits in the middle of a longer dry season (Bali: the dry window
    // ends Sep W2, the wet grade returns Nov W4; Bangkok: Dec W4 is not "before the
    // wet season", which starts May W1).
    const ws = wetSeasonOf(city);
    if (ws) {
      const wetSpan = label(runOf(city, ws.a, ws.len), lang);
      const prev = ((ws.a - 2 + 52) % 52) + 1;
      const prevLabel = weekLabelOf(prev, lang);
      return {
        kind,
        headline,
        turning: ko
          ? `우기는 ${wetSpan}이고, 그 전 ${prevLabel}까지는 비가 잦지 않아요`
          : `The wet season is ${wetSpan}; ${prevLabel} is the last week before it.`,
        rainyDays: dry.rain,
        highC: dry.hi,
        labels: [span, first, last, wetSpan, prevLabel],
        window: { a: dry.a, b: dry.b },
        span,
        short: realDry ? (ko ? "가장 맑아요" : "best time") : ko ? "비가 가장 적어요" : "driest stretch",
        timeline: timelineOf(city, dry.a, dry.b),
      };
    }

    // No three-week run of wet-grade weeks: name the wettest stretch for what it is
    // rather than calling any part of the year a wet-season edge (Sydney, Santorini).
    const wetSpan = label(wet, lang);
    return {
      kind,
      headline,
      turning: ko
        ? `비가 가장 잦은 때는 ${wetSpan}로 주당 비 ${n1(wet.rain)}일이에요`
        : `The wettest stretch is ${wetSpan} — about ${n1(wet.rain)} rainy days a week.`,
      rainyDays: dry.rain,
      highC: dry.hi,
      labels: [span, first, last, wetSpan],
      window: { a: dry.a, b: dry.b },
      span,
      short: realDry ? (ko ? "가장 맑아요" : "best time") : ko ? "비가 가장 적어요" : "driest stretch",
      timeline: timelineOf(city, dry.a, dry.b),
    };
  }

  if (kind === "temperate") {
    const run = pleasantRun(city);
    const span = label(run, lang);
    const warm = run.hi >= 18;
    // the rain happens in one season, or it does not — say which, in one clause
    const clustered = p.maxRain - p.minRain > 1.0 && p.maxRain >= 2.5;
    const wet = timing.wet;
    return {
      kind,
      headline: ko
        ? `${withJosa(span, "이", "가")} ${warm ? "따뜻해서" : "포근해서"} 여행하기 가장 좋아요`
        : warm
          ? `Warmest and most pleasant from ${weekLabelOf(run.a, lang)} to ${weekLabelOf(run.b, lang)}`
          : `Mildest from ${weekLabelOf(run.a, lang)} to ${weekLabelOf(run.b, lang)}`,
      turning: ko
        ? clustered
          ? `비가 몰리는 ${label(wet, lang)}만 피하면 돼요`
          : `비는 일 년 내내 주 ${Math.max(1, Math.round(p.meanRain))}일 안팎이라 기온만 보고 고르면 돼요`
        : clustered
          ? `Rain clusters in ${label(wet, lang)} — skip that run.`
          : `Rain sits around ${Math.max(1, Math.round(p.meanRain))} ${Math.max(1, Math.round(p.meanRain)) === 1 ? "day" : "days"} a week all year — pick by temperature.`,
      rainyDays: run.rain,
      highC: run.hi,
      labels: clustered ? [span, label(wet, lang)] : [span],
      window: { a: run.a, b: run.b },
      span,
      short: ko ? "여행하기 가장 좋아요" : "best time",
      timeline: timelineOf(city, run.a, run.b),
    };
  }

  // arid: no rain window to plan around, so the trip's question is the heat
  const heat = heatRun(city);
  const mild = pleasantRun(city);
  const wettest = Math.max(1, Math.round(p.maxRain));
  const mildSpan = label(mild, lang);
  return {
    kind,
    headline: ko ? "일 년 내내 비 걱정이 적은 편이에요" : "Generally dry and pleasant year-round",
    turning: heat
      ? ko
        ? `다만 ${label(heat, lang)}엔 낮이 크게 올라요. ${withJosa(mildSpan, "이", "가")} 더 편해요`
        : `Just skip the ${label(heat, lang)} heat. ${mildSpan} is lovelier.`
      : ko
        ? `비가 가장 많은 주도 주 ${wettest}일이라 어느 때든 괜찮아요`
        : `Even the wettest week stays under ${wettest} ${wettest === 1 ? "rainy day" : "rainy days"}.`,
    rainyDays: p.meanRain,
    highC: mild.hi,
    labels: heat ? [label(heat, lang), mildSpan] : [],
    // a hot run makes the mild stretch the answer (gold there); with no hot week at
    // all the whole year is the answer — `일 년 내내` with the full gold bar
    window: heat ? { a: mild.a, b: mild.b } : { a: 1, b: 52 },
    span: heat ? mildSpan : ko ? "일 년 내내" : "All year",
    short: heat ? (ko ? "가장 편해요" : "most comfortable") : ko ? "맑고 비 걱정 적어요" : "sunny and dry",
    timeline: timelineOf(city, heat ? mild.a : 1, heat ? mild.b : 52),
  };
}

/**
 * The two measured figures, in the reader's unit. `unit` is the page's `useUnit()`
 * value, or the language's own default (°F on the English page, °C on the Korean one)
 * while the page has not mounted — so the server's HTML and the first paint agree.
 */
export function conclusionBadges(c: CityConclusion, unit: "c" | "f", lang: Lang): { rain: string; temp: string } {
  const t = unit === "f" ? Math.round(c.highC * 1.8 + 32) : Math.round(c.highC);
  const n = Math.round(c.rainyDays);
  const rain =
    c.rainyDays < 0.5
      ? lang === "ko"
        ? "비 거의 없음"
        : "barely any rain"
      : lang === "ko"
        ? `비 ${n}일/주`
        : `${n} rainy ${n === 1 ? "day" : "days"}/wk`;
  // v3: compact, like every other temperature on the screen (`낮 21°`) — the
  // °C/°F toggle in the footer labels the unit for the whole page
  const temp = lang === "ko" ? `낮 ${t}°` : `high ${t}°`;
  return { rain, temp };
}
