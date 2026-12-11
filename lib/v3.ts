import type { City, Lang } from "./types";
import type { SignalKey } from "./signal";
import { MONTHS_EN, MONTHS_KO, monthIndex, weekLabel, weekOfMonth, weekRangeShort, weekStart } from "./format";
import { rainShort } from "./rain";
import { gradeOf, gradeRank, type Tone } from "./comfort";

/* ------------------------------------------------------------------ Korean particles */

/** Does the last Hangul syllable of `word` end in a final consonant (받침)? */
export function hasBatchim(word: string): boolean {
  const last = word.trim().slice(-1);
  const code = last.charCodeAt(0);
  if (!Number.isFinite(code) || code < 0xac00 || code > 0xd7a3) return false;
  return (code - 0xac00) % 28 !== 0;
}

/** 방콕과 / 오사카와, 방콕은 / 제주는, 1월이 / 3주차가 */
export function withJosa(word: string, withBatchim: string, withoutBatchim: string): string {
  return `${word}${hasBatchim(word) ? withBatchim : withoutBatchim}`;
}

/**
 * 6월로 / 12월로 / 3월 초로 / 2주차로 — the direction particle is not a plain
 * 받침 test: ㄹ is a final consonant but takes 로, everything else with a final
 * takes 으로. withJosa(word, "으로", "로") gets 세이셸으로 wrong.
 */
export function withDirection(word: string): string {
  const last = word.trim().slice(-1);
  const code = last.charCodeAt(0);
  const hangul = code >= 0xac00 && code <= 0xd7a3;
  const jong = hangul ? (code - 0xac00) % 28 : 0;
  return `${word}${jong !== 0 && jong !== 8 ? "으로" : "로"}`;
}

/** the week as a traveller names it: 1월 3주차 · Dec 10 – 16 */
export function weekName(w: number, lang: Lang, year: number): string {
  return lang === "ko" ? weekLabel(w, lang, year) : weekRangeShort(w, lang, year);
}

/** "Cyprus · Limassol" next to a "Cyprus" country label would read twice; drop the prefix */
export function shortCityName(name: string, country: string, lang: Lang): string {
  const sep = lang === "ko" ? " " : " · ";
  if (country && name.startsWith(country + sep)) {
    const rest = name.slice(country.length + sep.length).trim();
    if (rest) return rest;
  }
  return name;
}

/** "서울보다" · "vs Seoul" — the departure comparison label */
export function originVs(lang: Lang, originName: string): string {
  return lang === "ko" ? `${originName}보다` : `vs ${originName}`;
}

/* ------------------------------------------------------------------ dates as travellers say them */

function monthName(m: number, lang: Lang): string {
  return lang === "ko" ? MONTHS_KO[m] : MONTHS_EN[m];
}

/** compact day range for cards: 8/20–9/2 · Aug 20 – Sep 2 */
export function compactDays(a: number, b: number, lang: Lang, year: number): string {
  const s = weekStart(a, year);
  const e = weekStart(b, year);
  e.setUTCDate(e.getUTCDate() + 6);
  if (lang === "ko") return `${s.getUTCMonth() + 1}/${s.getUTCDate()}–${e.getUTCMonth() + 1}/${e.getUTCDate()}`;
  if (s.getUTCMonth() === e.getUTCMonth()) {
    return `${MONTHS_EN[s.getUTCMonth()]} ${s.getUTCDate()} – ${e.getUTCDate()}`;
  }
  return `${MONTHS_EN[s.getUTCMonth()]} ${s.getUTCDate()} – ${MONTHS_EN[e.getUTCMonth()]} ${e.getUTCDate()}`;
}

/** long day range under the best-time verdict: 8월 20일 – 9월 2일 · Aug 20 – Sep 2 */
export function longDays(a: number, b: number, lang: Lang, year: number): string {
  const s = weekStart(a, year);
  const e = weekStart(b, year);
  e.setUTCDate(e.getUTCDate() + 6);
  if (lang === "ko") {
    return `${s.getUTCMonth() + 1}월 ${s.getUTCDate()}일 – ${e.getUTCMonth() + 1}월 ${e.getUTCDate()}일`;
  }
  if (s.getUTCMonth() === e.getUTCMonth()) {
    return `${MONTHS_EN[s.getUTCMonth()]} ${s.getUTCDate()} – ${e.getUTCDate()}`;
  }
  return `${MONTHS_EN[s.getUTCMonth()]} ${s.getUTCDate()} – ${MONTHS_EN[e.getUTCMonth()]} ${e.getUTCDate()}`;
}

/**
 * The two-week window as a name a traveller would use:
 * 8월 3–4주차 / 8월 말 – 9월 초 · Aug weeks 3–4 / late Aug – early Sep
 */
export function spanPhrase(a: number, b: number, lang: Lang, year: number): string {
  const s = weekStart(a, year);
  const e = weekStart(b, year);
  e.setUTCDate(e.getUTCDate() + 6);
  const sm = s.getUTCMonth();
  const em = e.getUTCMonth();
  const sd = s.getUTCDate();
  const ed = e.getUTCDate();
  const wa = weekOfMonth(a, year);
  const wb = weekOfMonth(b, year);

  if (lang === "ko") {
    if (sm === em) return `${MONTHS_KO[sm]} ${wa}–${wb}주차`;
    if (sd >= 15) return `${MONTHS_KO[sm]} 말 – ${MONTHS_KO[em]} 초`;
    return `${MONTHS_KO[sm]} ${wa}주차 – ${MONTHS_KO[em]} ${wb}주차`;
  }
  if (sm === em) return `${MONTHS_EN[sm]} weeks ${wa}–${wb}`;
  if (sd >= 15) return `late ${MONTHS_EN[sm]} – early ${MONTHS_EN[em]}`;
  return `${MONTHS_EN[sm]} W${wa} – ${MONTHS_EN[em]} W${wb}`;
}

/** the same window in the tight right-hand column of the when-cards */
export function spanShort(a: number, b: number, lang: Lang, year: number): string {
  const s = weekStart(a, year);
  const e = weekStart(b, year);
  e.setUTCDate(e.getUTCDate() + 6);
  const sm = s.getUTCMonth();
  const em = e.getUTCMonth();
  if (lang === "ko") {
    if (sm === em) return `${MONTHS_KO[sm]} ${weekOfMonth(a, year)}–${weekOfMonth(b, year)}주차`;
    return `${MONTHS_KO[sm]} 말–${MONTHS_KO[em]} 초`;
  }
  if (sm === em) return `${MONTHS_EN[sm]} wk ${weekOfMonth(a, year)}–${weekOfMonth(b, year)}`;
  return `${MONTHS_EN[sm]} ${s.getUTCDate()}–${MONTHS_EN[em]} ${e.getUTCDate()}`;
}

/** the tight name used inside a headline: 8월 말 · late Aug */
export function spanVerdict(a: number, lang: Lang, year: number): string {
  const s = weekStart(a, year);
  const m = s.getUTCMonth();
  const d = s.getUTCDate();
  if (lang === "ko") {
    if (d >= 21) return `${MONTHS_KO[m]} 말`;
    if (d <= 7) return `${MONTHS_KO[m]} 초`;
    return `${MONTHS_KO[m]} ${weekOfMonth(a, year)}주차`;
  }
  if (d >= 21) return `late ${MONTHS_EN[m]}`;
  if (d <= 7) return `early ${MONTHS_EN[m]}`;
  return `${MONTHS_EN[m]} week ${weekOfMonth(a, year)}`;
}

/* ------------------------------------------------------------------ the year, in one sentence */

type MonthStat = { m: number; rain: number; mm: number; n: number };

function monthStats(city: City, year: number): MonthStat[] {
  const out: MonthStat[] = Array.from({ length: 12 }, (_, m) => ({ m, rain: 0, mm: 0, n: 0 }));
  for (let w = 1; w <= 52; w++) {
    const m = monthIndex(w, year);
    out[m].rain += city.weeks[w - 1].rain;
    out[m].mm += city.weeks[w - 1].mm;
    out[m].n += 1;
  }
  return out.map((x) => ({ ...x, rain: x.n ? x.rain / x.n : 0, mm: x.n ? x.mm / x.n : 0 }));
}

/** the month's sky rank on the same two-axis rule as the grid */
function monthRank(x: MonthStat): number {
  return gradeRank(x.rain, x.mm);
}

function growRun(stats: MonthStat[], start: number, ok: (x: MonthStat) => boolean): number[] {
  const pick = new Set<number>([start]);
  for (const dir of [1, -1]) {
    for (let step = 1; step < 5; step++) {
      const idx = (start + dir * step + 120) % 12;
      if (!ok(stats[idx]) || pick.size >= 5) break;
      pick.add(idx);
    }
  }
  // order them so the run reads forward on the calendar from the month after a gap
  const ordered: number[] = [];
  let begin = start;
  while (pick.has((begin - 1 + 12) % 12) && ordered.length < 12) begin = (begin - 1 + 12) % 12;
  for (let i = 0; i < 12 && ordered.length < pick.size; i++) {
    const m = (begin + i) % 12;
    if (pick.has(m)) ordered.push(m);
    else break;
  }
  return ordered.length ? ordered : [start];
}

function runLabel(run: number[], lang: Lang): string {
  if (run.length === 1) return monthName(run[0], lang);
  const first = monthName(run[0], lang);
  const last = monthName(run[run.length - 1], lang);
  return lang === "ko" ? `${first}~${last}` : `${first}–${last}`;
}

/**
 * "12월~2월이 가장 맑고, 5월~10월은 비가 잦아요."
 * Built from the same weekly cells the grid draws, through the same two-axis grade,
 * so the sentence can never describe a month the chart shows as wet as the dry one.
 */
export function yearSummary(city: City, lang: Lang): string {
  const stats = monthStats(city, 2027);
  const ranks = stats.map(monthRank);
  if (Math.max(...ranks) === Math.min(...ranks)) {
    return lang === "ko"
      ? `1년 내내 비가 비슷해요. 그중 맑은 때를 골라 보세요.`
      : `Rain stays similar all year — pick the clearest stretch.`;
  }
  const dry = stats.reduce((a, b) =>
    monthRank(b) > monthRank(a) || (monthRank(b) === monthRank(a) && b.rain < a.rain) ? b : a
  );
  const wet = stats.reduce((a, b) =>
    monthRank(b) < monthRank(a) || (monthRank(b) === monthRank(a) && b.mm > a.mm) ? b : a
  );
  const dryRun = growRun(stats, dry.m, (x) => monthRank(x) >= monthRank(dry));
  const wetRun = growRun(stats, wet.m, (x) => monthRank(x) <= monthRank(wet));
  const dryLabel = runLabel(dryRun, lang);
  const wetLabel = runLabel(wetRun, lang);
  if (dryLabel === wetLabel) {
    return lang === "ko"
      ? `1년 내내 비가 비슷해요. 그중 맑은 때를 골라 보세요.`
      : `Rain stays similar all year — pick the clearest stretch.`;
  }
  return lang === "ko"
    ? `비가 가장 적은 때는 ${dryLabel}, 가장 잦은 때는 ${withJosa(wetLabel, "이에요", "예요")}.`
    : `Least rain: ${dryLabel}. Most rain: ${wetLabel}.`;
}

/**
 * The wettest stretch of the year, as the one label under the 52-week grid.
 * `null` when the year has no wetter season (London, Amsterdam, Dublin): there the
 * honest line is “rain is even all year”, not “the wettest month is January–December”.
 */
export function wetWindowLabel(city: City, lang: Lang): string | null {
  const stats = monthStats(city, 2027);
  const ranks = stats.map(monthRank);
  if (Math.max(...ranks) === Math.min(...ranks)) return null;
  const wet = stats.reduce((a, b) =>
    monthRank(b) < monthRank(a) || (monthRank(b) === monthRank(a) && b.mm > a.mm) ? b : a
  );
  const run = growRun(stats, wet.m, (x) => monthRank(x) <= monthRank(wet));
  if (run.length >= 9) return null;
  return runLabel(run, lang);
}

/* ------------------------------------------------------------------ copy */

export type Conclusion = "ideal" | "good" | "mixed" | "wet" | "dryCold" | "dryHot";

/**
 * The verdict is about the trip failing, so the sky decides first, with the same two
 * axes as the grid: a 🌧️ week always reads as rain, a ⛅ week as on-and-off, and a
 * dry but freezing week as "dress for the cold", not "showers".
 */
export function conclusionFor(score: number, rain: number, mm: number, tmax: number): Conclusion {
  const tone = gradeOf(rain, mm, tmax).tone;
  if (tone === "wet") return "wet";
  if (tone === "mixed") return "mixed";
  if (tone === "ideal" && score >= 85 && tmax >= 12 && tmax < 32) return "ideal";
  // dry but scoring low: the discomfort is temperature, not rain
  if (tmax < 12) return "dryCold";
  if (tmax >= 32) return "dryHot";
  return "good";
}

/** per-week rain in the when-cards: 7일 내내 비 · rain almost daily */
export function perWeekRain(rain: number, lang: Lang, mm?: number): string {
  if (rain >= 6.5) return lang === "ko" ? "7일 내내 비" : "rain almost daily";
  // "Rarely a week" read as broken English under the hero — say what it means
  if (lang !== "ko" && rain < 0.35) return "barely any rain";
  const days = lang === "ko" ? `주당 비 ${rainShort(rain, lang)}` : `${rainShort(rain, lang)} a week`;
  // the second axis, only where it helps: a few wet days that bring a lot read as wet
  if (typeof mm === "number" && mm >= 15) return `${days} · ${Math.round(mm)}mm`;
  return days;
}

/** a month's rain on a region row: "주당 비 하루 정도" · "0.7 rainy days a week" */
export function rainPerWeekText(rain: number, lang: Lang): string {
  return lang === "ko" ? `주당 비 ${rainShort(rain, lang)}` : `${rain.toFixed(1)} rainy days a week`;
}

/** the one-word rain figure in the 3-stat row, kept short enough for a third of the card */
export function statRain(rain: number, lang: Lang): string {
  if (lang === "ko") return rainShort(rain, lang);
  if (rain >= 6.5) return "Daily";
  if (rain >= 5.5) return "6 days";
  if (rain >= 3.9) return "4–5 days";
  return rainShort(rain, lang);
}

export type WeekSay = "dry" | "some" | "mixed" | "wet";

/** the sentence under the 7-day strip follows the grade, not the day count */
export function weekSayOf(tone: Tone): WeekSay {
  if (tone === "ideal") return "dry";
  if (tone === "clear") return "some";
  if (tone === "mixed") return "mixed";
  return "wet";
}

export const V = {
  ko: {
    originChip: (origin: string) => `${origin} 출발`,
    q: "비 때문에 여행 망치기 싫다면",
    tagline: "비 없는 주간으로 여행 일정을 잡아보세요",
    search: "도시·나라 검색 (예: 방콕, 발리, 파리)",
    searchHint: (n: number) => `도시 이름 일부만 쳐도 찾아드려요 — ${n}곳`,
    whenQ: "언제 떠나면 가장 좋을까요?",
    unset: "아직 못 정했어요",
    weekHint: (range: string, outlook: string) => `${range} · ${outlook}`,
    ctaWeek: (city: string) => `${city} 날씨 보기`,
    ctaBest: (city: string) => `${city} 가장 맑은 때 보기`,
    listH: (label: string) => `${label}에 맑은 곳`,
    listSub: "비가 적고 맑은 순서예요",
    seeAll: (n: number) => `${n}곳 모두 보기`,
    showLess: "접기",
    countSub: (n: number) => `${n}곳 · 비가 적고 맑은 순서예요`,
    foot: "맑은 주간으로 골라도 하루이틀 비는 올 수 있어요. 그래도 비가 쏟아지는 우기·장마철만 피해도 여행 실패 확률은 확 줄어듭니다.",
    about: "소개",
    data: "데이터",
    privacy: "개인정보",
    dayNight: "낮 / 밤",
    weekRain: "일주일 비",
    wkRain: "주당 비",
    outfit: "옷차림",
    week7: "비 올 날이 언제인지",
    betterTitle: "더 맑은 주간",
    betterMoveWet: (label: string) => `${withDirection(label)} 옮기면 비 걱정이 줄어요`,
    betterMoveWetSmall: (label: string) => `${withDirection(label)} 옮기면 비가 조금 줄어요`,
    betterMoveMixed: (label: string) => `${withDirection(label)} 옮기면 일정이 편해요`,
    betterClear: (label: string) => `${withJosa(label, "이", "가")} 조금 더 맑아요`,
    yearTitle: "언제 떠나면 가장 맑을까요?",
    yearNow: (label: string) => label,
    yearPick: "다른 주간 고르기",
    conclusion: {
      ideal: "여행 일정 잡기 딱 좋아요",
      good: "일정 잡아도 괜찮아요",
      mixed: "비가 오락가락해요 — 일정은 여유 있게",
      wet: "비가 많은 주예요 — 일정을 옮기는 게 좋아요",
      dryCold: "비는 적어요 — 추위만 대비하면 괜찮아요",
      dryHot: "비는 적어요 — 더위만 피하면 괜찮아요",
    } as Record<Conclusion, string>,
    weekSay: {
      dry: "이 주는 비 걱정 없이 다닐 수 있어요",
      some: "비가 하루이틀 와요 — 우산 하나면 충분해요",
      mixed: "비가 오락가락해요 — 일정은 여유 있게",
      wet: "비가 많은 주예요 — 실내 일정을 섞어 두세요",
    },
    /** one short phrase under the week switch: the week's sky, before any number */
    weekOutlook: (tone: Tone) =>
      tone === "ideal"
        ? "비 걱정이 거의 없어요"
        : tone === "clear"
          ? "비가 하루이틀 와요"
          : tone === "mixed"
            ? "비가 오락가락해요"
            : "비가 많아요",
    bestHeading: "언제 가면 좋을까요?",
    bestSub: "1년 중 딱 세 시기만 골랐어요",
    bestPeak: "가장 맑을 때",
    bestAlt: "덜 붐비고 맑을 때",
    bestWet: "비가 가장 많은 때",
    bestPeakNote: (range: string) => `${range}, 2주 내내 비 걱정이 가장 적어요`,
    bestAltNote: "성수기 3주 전이라 한산하고, 날씨도 괜찮아요",
    bestWetNote: "우기라 일정 조정을 추천해요",
    bestLock: "이 2주로 일정을 잡으면 비 때문에 망칠 걱정이 가장 적어요",
    bestNote: "‘덜 붐비고’는 요금·혼잡 실측이 아니라 성수기 3주 전이라는 위치로 본 추천이에요.",
    compareLink: "다른 도시와 비교",
    bestLink: "언제 가면 좋을까?",
    weekLink: "이 주간 날씨 자세히 보기",
    datesYet: "날짜는 아직",
    twoWeeks: "2주",
    planLabel: "여행 일정에 대입하면",

    /* the home board: next month, the places people actually go */
    signal: {
      ideal: { emoji: "☀️", label: "딱 좋아요" },
      fine: { emoji: "🌤️", label: "무난해요" },
      rain: { emoji: "🌧️", label: "비 잦아 피하세요" },
      cold: { emoji: "❄️", label: "추위·방한 필수" },
    } as Record<SignalKey, { emoji: string; label: string }>,
    popularTitle: (month: string) => `${month} 인기 여행지, 맑은 주간부터 바로 확인하세요`,
    popularSub: "어디가 붐비고 비가 적은지 한눈에 비교해 보세요",
    popularHint: "순위는 인지도에 이번 달 여행객 수를 더해 정했어요 · 도시를 누르면 그 달 가장 맑은 주간으로 가요",
    coldSay: "추위 대비",
    allPlaces: (n: number) => `${n}개 도시 월별 날씨 보며 고르기`,
    allTitle: (n: number) => `여행지 ${n}곳`,
    allSub: "지역별로 모았어요. 도시마다 가장 맑은 2주가 붙어 있어요.",
    explore: {
      title: (n: number) => `${n}곳 중 어디든, 비 안 오는 주간부터 찾아보세요`,
      sub: (n: number) => `여행할 달만 고르면, ${n}개 도시 중 가장 맑은 곳부터 바로 보여드려요`,
      search: "도시·나라 검색 (예: 다낭, 베트남)",
      regionAll: "전체",
      when: "언제 가나요?",
      allMonths: "전체",
      count: (n: number) => `${n}곳`,
      sortedByMonth: (month: string) => `${month} 날씨가 좋은 순서예요`,
      recommended: (a: string, b: string) => (a === b ? `${a} 추천` : `${a}~${b} 추천`),
      empty: "조건에 맞는 도시가 없어요. 달이나 지역을 바꿔볼까요?",
      reset: "조건 초기화",
      openMonth: (city: string, month: string) => `${city} ${month} 가장 맑은 주간 보기`,
    },

    /* the city screen, 52 weeks first */
    heroWhenTag: "1년 중 가장 맑은 2주",
    whenTitle: "언제 가면 좋을까요?",
    whenSub: "가장 맑을 때, 덜 붐빌 때, 피할 때 — 세 가지만 골랐어요",
    gridTitle: "1년 중 비 없는 주간을 한눈에 골라보세요",
    gridTapHint: "궁금한 주간을 누르면 옷차림·연휴까지 바로 확인해요",
    gridBack: "언제 가면 좋을까?",
    wetNote: (label: string) => `비가 가장 많은 때는 ${withJosa(label, "이에요", "예요")}`,
    wetEven: "비가 사시사철 고르게 와요 — 어느 때든 우산은 챙기세요",
  },
  en: {
    originChip: (origin: string) => `From ${origin}`,
    q: "Don't let rain ruin your trip",
    tagline: "Plan your dates around the driest weeks",
    search: "Search a city (e.g. Osaka, Bali)",
    searchHint: (n: number) => `Part of a name is enough — ${n} places`,
    whenQ: "When's the best week to go?",
    unset: "No dates yet",
    weekHint: (range: string, outlook: string) => `${range} · ${outlook}`,
    ctaWeek: (city: string) => `See ${city} weather`,
    ctaBest: (city: string) => `See ${city}'s clearest weeks`,
    listH: (label: string) => `Clearest places, ${label}`,
    listSub: "Driest and clearest first",
    seeAll: (n: number) => `See all ${n} places`,
    showLess: "Show fewer",
    countSub: (n: number) => `${n} places · best weather first`,
    foot: "Even in a sunny week, a brief shower can still happen. Still, dodging the monsoon season alone makes all the difference.",
    about: "About",
    data: "Data",
    privacy: "Privacy",
    dayNight: "High / Low",
    weekRain: "Rain / week",
    wkRain: "Rain a week",
    outfit: "What to wear",
    week7: "Which days get rain",
    betterTitle: "A clearer week",
    betterMoveWet: (label: string) => `Move to ${label} and leave the rain behind`,
    betterMoveWetSmall: (label: string) => `Move to ${label} for a little less rain`,
    betterMoveMixed: (label: string) => `${label} keeps plans on track`,
    betterClear: (label: string) => `${label} is a little clearer`,
    yearTitle: "When's it clearest all year?",
    yearNow: (label: string) => label,
    yearPick: "Pick another week",
    conclusion: {
      ideal: "Lock in your dates",
      good: "A safe week to book",
      mixed: "Showers on and off — keep plans loose",
      wet: "Rain-heavy — move the week if you can",
      dryCold: "Little rain — just dress for the cold",
      dryHot: "Little rain — just plan around the heat",
    } as Record<Conclusion, string>,
    weekSay: {
      dry: "No rain to plan around this week",
      some: "A shower or two — one umbrella is enough",
      mixed: "Showers on and off — keep the day loose",
      wet: "A wet week — mix in indoor plans",
    },
    weekOutlook: (tone: Tone) =>
      tone === "ideal"
        ? "barely any rain"
        : tone === "clear"
          ? "a shower or two"
          : tone === "mixed"
            ? "showers on and off"
            : "a wet week",
    bestHeading: "When should you go?",
    bestSub: "Three stretches out of the year",
    bestPeak: "Clearest 2 weeks",
    bestAlt: "Clear, less busy",
    bestWet: "Wettest stretch",
    bestPeakNote: (range: string) => `${range} — the least rain you'll get all year`,
    bestAltNote: "Three weeks before peak season: quieter, still clear",
    bestWetNote: "Peak rainy season — shift your dates",
    bestLock: "Book these two weeks and weather is the last thing that ruins the trip",
    bestNote: "“Less busy” is a position relative to peak season, not measured crowd data.",
    compareLink: "Compare with another city",
    bestLink: "When to go",
    weekLink: "See this week in detail",
    datesYet: "dates not set",
    twoWeeks: "2 weeks",
    planLabel: "If you book this",

    /* the home board: next month, the places people actually go */
    signal: {
      ideal: { emoji: "☀️", label: "Great time" },
      fine: { emoji: "🌤️", label: "Fine" },
      rain: { emoji: "🌧️", label: "Rainy — skip" },
      cold: { emoji: "❄️", label: "Bundle up" },
    } as Record<SignalKey, { emoji: string; label: string }>,
    popularTitle: (month: string) => `Popular in ${month} — see the clearest weeks first`,
    popularSub: "Compare which places get busy and which get the least rain, at a glance.",
    popularHint: "Ranked by how well known a place is plus this month's arrivals · tap a city for its clearest week",
    coldSay: "Bundle up",
    allPlaces: (n: number) => `Browse ${n} cities by monthly weather`,
    allTitle: (n: number) => `All ${n} destinations`,
    allSub: "Grouped by region. Every city carries its clearest 2 weeks.",
    explore: {
      title: (n: number) => `Find sunny weeks across ${n} destinations`,
      sub: (n: number) => `Pick your travel month to see the driest, clearest of ${n} destinations first`,
      search: "Search a city or country (e.g. Da Nang, Vietnam)",
      regionAll: "All",
      when: "When?",
      allMonths: "Any month",
      count: (n: number) => `${n} ${n === 1 ? "place" : "places"}`,
      sortedByMonth: (month: string) => `Clearest in ${month} first`,
      recommended: (a: string, b: string) => (a === b ? `Best in ${a}` : `Best ${a}–${b}`),
      empty: "No destination matches that. Try another month or region?",
      reset: "Reset filters",
      openMonth: (city: string, month: string) => `${city} — clearest week in ${month}`,
    },

    /* the city screen, 52 weeks first */
    heroWhenTag: "The 2 clearest weeks of the year",
    whenTitle: "When should you go?",
    whenSub: "The clearest stretch, the quieter one, and the one to skip",
    gridTitle: "Pick a rain-free week at a glance",
    gridTapHint: "Tap any week to see what to pack — and whether a holiday falls in it",
    gridBack: "When to go",
    wetNote: (label: string) => `Wettest stretch: ${label}`,
    wetEven: "Rain is even all year — bring a shell whenever you go",
  },
} as const;

export function v3(lang: Lang) {
  return V[lang];
}
