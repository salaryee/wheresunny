import type { City, Lang } from "./types";
import { weekLabel } from "./format";
import { timingOf } from "./timing";
import { runLabel } from "./timing-words";
import { withJosa } from "./v3";

/**
 * The verdict on the compare screen: one sentence that decides the week.
 *
 * A reader comparing two cities for the same week wants the answer, not two columns of
 * numbers to subtract. The numbers still sit in the five-row table below; this card says
 * what they add up to, and — when one city loses — when that city would have won.
 *
 * Three shapes:
 *
 *   clear — one city is meaningfully drier that week. The margin is quoted as the
 *           relative chance of rain (a day count reads smaller than it feels), unless
 *           both places are already dry, where a percentage would invent a difference
 *           nobody feels: "두 곳 다 비 걱정이 적은 시기예요".
 *   wet   — both are in their rainy season, so "much nicer" would be a lie; the city
 *           that rains one day less is named as the lesser evil.
 *   tie   — rain and temperature are close enough that the calendar should decide.
 *
 * When the rain is level but the afternoons are not — Cairo and Dubai in July — the
 * warmer/cooler week decides instead, and the card says so without pretending the rain
 * made the difference.
 *
 * Everything is the selected week's own 10-year normal (`data/weekly.json`); the alt
 * line comes from `timingOf(city).dry`, the same run every other screen calls the
 * driest, so the advice and the 52-week grid cannot disagree.
 */

export type CompareVerdictCase = "clear" | "wet" | "tie";

export type CompareVerdict = {
  case: CompareVerdictCase;
  /** the one sentence — the card's title */
  title: string;
  /** why, in measured terms */
  evidence: string;
  /** the losing city's better window, or null when nobody lost */
  alt: string | null;
  /** the city the card calls better, or null on a tie */
  winner: "a" | "b" | null;
};

/** from here one city gets "far" less rain than the other (the headline's word) */
const FAR_GAP = 1.5;
/** a gap under this many rainy days a week is not a difference a trip can feel */
const CLEAR_GAP = 0.6;
/** from here a week is wet season, not merely showery */
const WET_DAYS = 3.0;
/** below this many rainy days a week, a relative percentage is noise, not news */
const DRY_DAYS = 1.0;
/** a daytime-high gap this wide decides a trip on its own */
const CLEAR_TEMP = 4;

function round1(x: number): number {
  return Math.round(x * 10) / 10;
}

export function compareVerdict(a: City, b: City, week: number, lang: Lang, year = 2027): CompareVerdict {
  const ko = lang === "ko";
  const ka = a.weeks[week - 1];
  const kb = b.weeks[week - 1];
  const nameA = ko ? a.ko : a.en;
  const nameB = ko ? b.ko : b.en;
  const label = weekLabel(week, lang, year);

  const gap = Math.abs(ka.rain - kb.rain);
  const tempGap = Math.abs(ka.tmax - kb.tmax);
  // fewer rainy days decides; the week's total only breaks an exact tie
  const rainWins = ka.rain === kb.rain ? (ka.mm <= kb.mm ? "a" : "b") : ka.rain < kb.rain ? "a" : "b";
  // when the rain is level, the afternoon closer to a pleasant 22 °C decides
  const tempWins = Math.abs(ka.tmax - 22) <= Math.abs(kb.tmax - 22) ? "a" : "b";
  const better = gap >= CLEAR_GAP ? rainWins : tempWins;
  const winnerName = better === "a" ? nameA : nameB;
  const loserName = better === "a" ? nameB : nameA;
  const loser = better === "a" ? kb : ka;
  const win = better === "a" ? ka : kb;
  const bothWet = Math.min(ka.rain, kb.rain) >= WET_DAYS;

  // the losing city's own dry run — the window its city page calls the best
  const loserDry = timingOf(better === "a" ? b : a).dry;
  const altWindow = runLabel(loserDry.a, loserDry.b, lang);
  const alt = ko
    ? `${withJosa(loserName, "은", "는")} ${altWindow}에 가면 ${loserDry.rain < 1.0 ? "비 걱정 없어요" : "비가 가장 적어요"}`
    : `Want ${loserName} instead? Aim for ${altWindow} for dry skies.`;

  if (gap < CLEAR_GAP && tempGap < CLEAR_TEMP) {
    return {
      case: "tie",
      winner: null,
      title: ko ? `${label}엔 두 도시 날씨가 거의 비슷해요` : `Weather is nearly a tie in ${label}`,
      evidence: ko
        ? "비 올 확률과 기온 차이가 크지 않아 일정에 맞춰 고르셔도 좋아요"
        : "Rain chances and temperatures are very close — pick based on your trip vibe.",
      alt: null,
    };
  }

  if (bothWet && gap >= CLEAR_GAP) {
    const days = Math.max(1, Math.round(gap));
    return {
      case: "wet",
      winner: better,
      title: ko
        ? `${label}는 두 곳 다 우기예요. 그나마 비가 주 ${days}일 적은 ${withJosa(winnerName, "이", "가")} 나아요`
        : `Both are in wet season in ${label}, but ${winnerName} edges ahead with ${days} fewer rainy ${days === 1 ? "day" : "days"}/wk.`,
      evidence: ko
        ? `${winnerName} 주 ${round1(win.rain)}일 · ${loserName} 주 ${round1(loser.rain)}일 — 어느 쪽이든 우산은 챙기세요`
        : `${winnerName} ${round1(win.rain)} · ${loserName} ${round1(loser.rain)} rainy days a week — pack rain gear either way.`,
      alt,
    };
  }

  // the rain is level, the afternoons are not: say which one, without quoting rain
  if (gap < CLEAR_GAP) {
    return {
      case: "clear",
      winner: better,
      title: ko
        ? `${label}엔 ${withJosa(winnerName, "이", "가")} 훨씬 쾌적해요`
        : `${winnerName} is the clear winner for ${label}`,
      evidence: ko
        ? `비는 비슷해도 낮 기온이 ${winnerName} 쪽이 여행하기 좋아요`
        : `Rain is a wash — the daytime high strongly favours ${winnerName}.`,
      alt,
    };
  }

  const percent = Math.min(99, Math.round((1 - win.rain / loser.rain) * 100));
  const fewer = Math.max(1, Math.round(gap));
  // a percentage against a nearly rainless city would invent a difference nobody feels
  const lookFlat = loser.rain < DRY_DAYS;
  return {
    case: "clear",
    winner: better,
    title: ko
      ? `${label}엔 ${withJosa(winnerName, "이", "가")} 훨씬 쾌적해요`
      : `${winnerName} is the clear winner for ${label}`,
    evidence: ko
      ? lookFlat
        ? `두 곳 다 비 걱정이 적은 시기예요 (${winnerName} 주 ${round1(win.rain)}일 · ${loserName} 주 ${round1(loser.rain)}일)`
        : `${loserName}보다 비 올 확률이 ${percent}% 낮고, 비 오는 날도 주 ${fewer}일 적어요`
      : lookFlat
        ? `Both are dry this week (${winnerName} ${round1(win.rain)} · ${loserName} ${round1(loser.rain)} rainy days/wk)`
        : `${percent}% less likely to rain than ${loserName} — ${fewer} fewer rainy ${fewer === 1 ? "day" : "days"} a week.`,
    alt,
  };
}

/**
 * The compare page's one-line headline (toss-flat v2, 2026-12-23) — the same
 * decision `compareVerdict` already made, said in the short form a reader scans:
 *
 *   `방콕이 비가 훨씬 적어요` / `Bangkok gets far less rain`   (rain gap ≥ 1.5 days)
 *   `방콕이 비가 더 적어요`   / `Bangkok gets less rain`       (gap 0.6–1.5)
 *   `방콕이 비가 조금 적어요` / `Bangkok gets a little less rain` (both wet)
 *   `둘 다 비 걱정이 적어요`  / `Both are dry this week`       (both under 1 day)
 *   `방콕이 훨씬 쾌적해요`     / `Bangkok is the more comfortable pick` (temperature decides)
 *   `날씨는 거의 비슷해요`     / `Weather is nearly a tie`
 *
 * No week label and no adjective the data cannot carry: the week sits on the tag
 * line above it (`같은 주간 · 2월 1주차`), and every word comes from the two cells.
 */
export function compareHeadline(a: City, b: City, week: number, lang: Lang, year = 2027): string {
  const ko = lang === "ko";
  const v = compareVerdict(a, b, week, lang, year);
  if (!v.winner) return ko ? "날씨는 거의 비슷해요" : "Weather is nearly a tie";
  const ka = a.weeks[week - 1];
  const kb = b.weeks[week - 1];
  const winnerName = v.winner === "a" ? (ko ? a.ko : a.en) : ko ? b.ko : b.en;
  const win = v.winner === "a" ? ka : kb;
  const lose = v.winner === "a" ? kb : ka;
  const gap = Math.abs(ka.rain - kb.rain);
  if (gap >= CLEAR_GAP) {
    if (Math.min(ka.rain, kb.rain) >= WET_DAYS) {
      return ko ? `${withJosa(winnerName, "이", "가")} 비가 조금 적어요` : `${winnerName} gets a little less rain`;
    }
    if (lose.rain < DRY_DAYS) {
      return ko ? "둘 다 비 걱정이 적어요" : "Both are dry this week";
    }
    const far = gap >= FAR_GAP;
    if (ko) return `${withJosa(winnerName, "이", "가")} 비가 ${far ? "훨씬 " : ""}적어요`;
    return `${winnerName} gets ${far ? "far " : ""}less rain`;
  }
  return ko ? `${withJosa(winnerName, "이", "가")} 훨씬 쾌적해요` : `${winnerName} is the more comfortable pick`;
}
