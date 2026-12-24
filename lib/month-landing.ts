import type { City, Lang } from "./types";
import { CITIES, CITY_COUNT } from "./data";
import { monthOutlook } from "./signal";
import { clearestWeekInMonth, fameOf } from "./region-board";
import { MONTHS_EN_LONG } from "./format";
import { weekName } from "./timing-words";
import { withDirection, withJosa, shortCityName } from "./v3";

/**
 * The monthly landing pages — `/best-time/february` and `/ko/month/2`.
 *
 * One page answers one search: "where should I go in February for sun?". It is
 * ranked on the same 52 weekly cells the city pages and the explorer draw, so a row
 * can never disagree with the city it opens: the month's rainy days and temperatures
 * are the average of the weeks that start inside that month (`monthOutlook`), and the
 * week named on a row is the clearest one of that month (`clearestWeekInMonth`) —
 * the same week the explorer's month mode opens.
 *
 * Two honest guards, both already used elsewhere on the site:
 *  · a month whose daytime high stays under 5°C is not a "sunny trip" (a frozen week
 *    is dry, not good), and one above 35°C is not a comfortable one either;
 *  · Korea is left out — the reader departs from there, and the home board's popular
 *    pool makes the same choice. The six Korean cities stay in /destinations.
 *
 * Everything is memoised per month: twelve pages are built once per deploy.
 */

/** below this the month is frozen rather than dry — the same cut as timingOf's dry run */
const COLD_HI = 5;
/** at or above this the site's grade stops calling a week ideal (comfort.ts) */
const HOT_HI = 35.5;
/** a week at or under this many rainy days is the site's ☀️/🌤️ edge (comfort.ts: 2.5) */
const DRY_RAIN = 1.5;
export const TOP_N = 20;

export type MonthCity = {
  city: City;
  /** rainy days in a 7-day week, averaged over the month */
  rain: number;
  /** rain total of a week (mm), averaged over the month */
  mm: number;
  /** daytime high of the month (°C) */
  hi: number;
  /** night low of the month (°C) */
  lo: number;
  /** the clearest week whose start falls in this month */
  week: number;
};

type Group = { id: string; ko: string; en: string; regions: string[] };

/** the regions a reader plans by, not the ten-way taxonomy the data uses */
const GROUPS: Group[] = [
  { id: "southeast-asia", ko: "동남아시아", en: "Southeast Asia", regions: ["southeast-asia"] },
  { id: "east-asia", ko: "동아시아", en: "East Asia", regions: ["east-asia"] },
  { id: "south-asia", ko: "남아시아", en: "South Asia", regions: ["south-asia"] },
  { id: "middle-east", ko: "중동", en: "The Middle East", regions: ["middle-east"] },
  { id: "europe", ko: "유럽", en: "Europe", regions: ["europe"] },
  { id: "americas", ko: "미주", en: "The Americas", regions: ["north-america", "latin-america", "caribbean"] },
  { id: "oceania", ko: "오세아니아", en: "Oceania", regions: ["oceania"] },
  { id: "africa", ko: "아프리카", en: "Africa", regions: ["africa"] },
];

/* ------------------------------------------------------------------ numbers as words */

/**
 * Both languages print the same metric units on the monthly landing pages (Phase 2
 * "A안", 2026-12-21). The English pages used to mix a fixed °F/in list with one °C
 * sentence in the filter note; the cleaner fix was to serve the whole page in °C/mm
 * in every language — the same units as the underlying weekly dataset — and keep the
 * °C/°F switch off on these addresses. A reader who wants °F flips it on any city page.
 */

/** 27°C — the monthly landing prints °C in both languages */
export function monthTemp(c: number, lang: Lang): string {
  void lang;
  return `${Math.round(c)}°C`;
}

/** 6mm · 0.2mm — millimetres in both languages */
export function monthMm(mm: number, lang: Lang): string {
  void lang;
  return mm < 10 ? `${mm.toFixed(1)}mm` : `${Math.round(mm)}mm`;
}

/** 0.4일 · 0.4 days — a league table needs the decimal the words drop */
export function monthRain(rain: number, lang: Lang): string {
  const one = rain < 0.05 ? "0" : rain.toFixed(1);
  return lang === "ko" ? `${one}일` : `${one} ${one === "1.0" ? "day" : "days"}`;
}

/** the row's figure with its noun: `주당 비 0.4일` · `0.4 rainy days/wk` */
export function monthRainLabel(rain: number, lang: Lang): string {
  const one = rain.toFixed(1);
  return lang === "ko" ? `주당 비 ${one}일` : `${one} rainy ${one === "1.0" ? "day" : "days"}/wk`;
}

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

function monthName(month: number, lang: Lang): string {
  return lang === "ko" ? `${month + 1}월` : MONTHS_EN_LONG[month];
}

/** "Malta · Valletta" next to the country "Malta" would read twice — the site's own rule */
export function cityLabel(city: City, lang: Lang): string {
  return shortCityName(lang === "ko" ? city.ko : city.en, lang === "ko" ? city.countryKo : city.countryEn, lang);
}

/* ------------------------------------------------------------------ the ranking */

function rankMonth(month: number, lang: Lang): MonthCity[] {
  const out: MonthCity[] = [];
  for (const city of CITIES) {
    if (city.cc === "KR") continue; // the reader travels outbound; the home board says the same
    const o = monthOutlook(city, month);
    if (!o) continue;
    out.push({
      city,
      rain: o.rain,
      mm: o.mm,
      hi: o.tmax,
      lo: o.tmin,
      week: clearestWeekInMonth(city, month),
    });
  }
  // fewest rainy days first — the order the page promises; equal days fall back to
  // rainfall, then to the places more readers are actually booking
  return out.sort(
    (a, b) =>
      a.rain - b.rain ||
      a.mm - b.mm ||
      fameOf(b.city.slug, lang) - fameOf(a.city.slug, lang) ||
      a.city.slug.localeCompare(b.city.slug)
  );
}

/** cities a "sunny trip" can honestly recommend in this month */
function mild(rows: MonthCity[]): MonthCity[] {
  return rows.filter((r) => r.hi >= COLD_HI && r.hi < HOT_HI);
}

const RANK_CACHE = new Map<string, MonthCity[]>();
const MILD_CACHE = new Map<string, MonthCity[]>();

function ranked(month: number, lang: Lang): MonthCity[] {
  const key = `${lang}:${month}`;
  const hit = RANK_CACHE.get(key);
  if (hit) return hit;
  const rows = rankMonth(month, lang);
  RANK_CACHE.set(key, rows);
  MILD_CACHE.set(key, mild(rows));
  return rows;
}

function mildOf(month: number, lang: Lang): MonthCity[] {
  ranked(month, lang);
  return MILD_CACHE.get(`${lang}:${month}`)!;
}

/** the twenty rows the page prints — `lang` picks the language's fame tie-break */
export function monthRows(month: number, lang: Lang = "ko"): MonthCity[] {
  return mildOf(month, lang).slice(0, TOP_N);
}

/* ------------------------------------------------------------------ regional notes */

/** this month's average rainy days for a region, and its rank 1..12 among the year */
function regionSeason(g: Group, month: number): { avg: number; rank: number; count: number } {
  const cities = CITIES.filter((c) => c.cc !== "KR" && g.regions.includes(c.region));
  const per = (m: number) => {
    let rain = 0;
    let n = 0;
    for (const c of cities) {
      const o = monthOutlook(c, m);
      if (!o) continue;
      rain += o.rain;
      n += 1;
    }
    return n ? rain / n : 0;
  };
  const year = Array.from({ length: 12 }, (_, m) => per(m));
  const avg = year[month];
  const rank = year.filter((r) => r < avg).length + 1;
  return { avg, rank, count: cities.length };
}

export type RegionNote = {
  id: string;
  label: string;
  count: number;
  rank: number;
  text: string;
};

/**
 * One paragraph per region: what this month measures there, which three places lead,
 * and the one caveat a reader would otherwise meet after booking (a frozen city, or
 * the region's own wet season). Numbers only — no climate claim that is not in the
 * dataset.
 */
export function regionNotes(month: number, lang: Lang): RegionNote[] {
  const rows = mildOf(month, lang);
  const ko = lang === "ko";
  const m = monthName(month, lang);

  return GROUPS.map((g) => {
    const { avg, rank, count } = regionSeason(g, month);
    const pool = rows.filter((r) => g.regions.includes(r.city.region));
    const dry = pool.filter((r) => r.rain <= DRY_RAIN).length;
    const lead = pool.slice(0, 3);

    const names = lead.map((r) => cityLabel(r.city, lang));
    const nameList = ko
      ? names.length > 1
        ? `${names.slice(0, -1).join("·")}·${names[names.length - 1]}`
        : names[0] ?? ""
      : names.length > 1
      ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`
      : names[0] ?? "";

    const pieces: string[] = [];
    if (ko) {
      pieces.push(
        `${m} 이 지역의 주당 비는 평균 ${withDirection(monthRain(avg, lang))}, 1년 ${
          rank === 1 ? "중 가장 적어요" : `중 ${rank}번째로 적어요`
        }.`
      );
      if (dry > 0 && nameList) {
        pieces.push(`주당 비 ${DRY_RAIN}일 이하로 맑은 곳이 ${dry}곳이에요. 그중 ${nameList} 등이 가장 건조해요.`);
      } else if (nameList) {
        pieces.push(`주당 비 ${DRY_RAIN}일 이하인 곳은 없고, ${nameList} 등이 가장 나아요.`);
      }
      if (rank === 12) pieces.push("이 지역에서 1년 중 비가 가장 많은 달이라, 비를 피하려면 다른 달을 보세요.");
      const hot = lead.find((r) => r.hi >= 33);
      const cold = lead.find((r) => r.hi < 12);
      if (hot) {
        pieces.push(`${withJosa(cityLabel(hot.city, lang), "은", "는")} 낮 ${monthTemp(hot.hi, lang)}까지 올라 더위 대비가 필요해요.`);
      } else if (cold) {
        pieces.push(`${withJosa(cityLabel(cold.city, lang), "은", "는")} 맑지만 낮 ${monthTemp(cold.hi, lang)}로 쌀쌀해요.`);
      }
    } else {
      const a = avg.toFixed(1);
      pieces.push(
        `These cities average ${a} rainy ${a === "1.0" ? "day" : "days"} a week in ${m} — the ${
          rank === 1 ? "driest" : `${ordinal(rank)} driest`
        } month of their year.`
      );
      if (dry > 0 && nameList) {
        pieces.push(`${dry} of them stay at ${DRY_RAIN} rainy days or fewer; ${nameList} are the driest.`);
      } else if (nameList) {
        pieces.push(`None of them stays under ${DRY_RAIN} rainy days; ${nameList} come closest.`);
      }
      if (rank === 12) pieces.push("This is the wettest month of the year here — look at another month to dodge the rain.");
      const hot = lead.find((r) => r.hi >= 33);
      const cold = lead.find((r) => r.hi < 12);
      if (hot) {
        pieces.push(`${cityLabel(hot.city, lang)} reaches ${monthTemp(hot.hi, lang)} by day, so pack for heat.`);
      } else if (cold) {
        pieces.push(`${cityLabel(cold.city, lang)} is dry but only ${monthTemp(cold.hi, lang)} by day.`);
      }
    }

    return { id: g.id, label: ko ? g.ko : g.en, count, rank, text: pieces.join(" ") };
  });
}

/* ------------------------------------------------------------------ the page's own words */

/**
 * One line per month about where the sun is — the sentence that keeps twelve pages
 * from reading like the same page twelve times. Climate geography, not a dataset
 * claim: the numbers beside it are the dataset's.
 */
const SEASON_KO = [
  "북반구 열대의 건기가 한창이고, 남반구는 한여름이에요.",
  "동남아·카리브의 건기가 절정이고, 남반구의 여름도 아직 맑은 달이에요.",
  "동남아 건기의 끝자락이고, 유럽은 겨울비가 잦아지는 달이에요.",
  "지중해는 맑은 봄이 시작되고, 남아시아는 우기 전 가장 더운 달이에요.",
  "지중해와 유럽 남부가 1년 중 가장 맑고, 동남아는 우기가 시작돼요.",
  "유럽의 여름이 막 열리고, 남반구는 건기에 들어가요.",
  "지중해가 가장 건조하고, 동남아·남아시아는 우기 한복판이에요.",
  "지중해의 건조함이 이어지고, 남반구의 건기도 계속돼요.",
  "지중해는 아직 맑고, 동남아의 우기는 저물어 가요.",
  "동남아의 우기가 끝나고, 남반구는 건기의 끝자락이에요.",
  "동남아·카리브의 건기가 시작되고, 유럽은 흐리고 비가 잦아요.",
  "동남아·카리브가 1년 중 가장 맑고, 남반구는 한여름이에요.",
];

const SEASON_EN = [
  "The tropics of the northern hemisphere are deep in their dry season, and the southern hemisphere is at midsummer.",
  "Southeast Asia and the Caribbean are at the peak of their dry season; the southern summer is still a clear one.",
  "Southeast Asia's dry season is winding down, while Europe's winter rain is easing off.",
  "The Mediterranean's clear spring begins, and South Asia has its hottest month before the monsoon.",
  "The Mediterranean and southern Europe are at their clearest; Southeast Asia's monsoon begins.",
  "Europe's summer opens, and the southern hemisphere enters its dry season.",
  "The Mediterranean is at its driest; Southeast Asia and South Asia are in the middle of the monsoon.",
  "The Mediterranean stays dry, and so does the southern hemisphere.",
  "The Mediterranean is still clear, and Southeast Asia's monsoon is fading.",
  "Southeast Asia's monsoon ends, and the southern hemisphere's dry season is winding down.",
  "Southeast Asia and the Caribbean enter their dry season; Europe turns grey and wet.",
  "Southeast Asia and the Caribbean are at their clearest, and the southern hemisphere is at midsummer.",
];

export type MonthCopy = {
  h1: string;
  intro: string;
  facts: string;
  listTitle: string;
  listNote: string;
  regionTitle: string;
  monthsTitle: string;
  allDestinations: string;
  openCity: string;
};

/** the <title>/<meta description> pair — the layout appends `· WhereSunny`, so it is not here */
export function monthSeo(month: number, lang: Lang): { title: string; description: string } {
  if (lang === "ko") {
    return {
      title: `${month + 1}월 해외여행지 추천 — 비 적고 맑은 건기 여행지 TOP ${TOP_N}`,
      description: `${month + 1}월에 주당 비가 가장 적은 해외여행지 ${TOP_N}곳. ${CITY_COUNT}개 도시의 ${month + 1}월 강수일·강수량·낮/밤 기온을 NASA 10년·WMO 30년 데이터로 비교했어요. 권역별 건기 특징까지 한눈에.`,
    };
  }
  return {
    title: `Best Places to Visit in ${MONTHS_EN_LONG[month]} for Sunny Weather`,
    description: `${MONTHS_EN_LONG[month]}'s ${TOP_N} driest of ${CITY_COUNT} destinations: rainy days a week, weekly rainfall in millimetres and daytime highs in °C, ranked from 10 years of NASA data and WMO 1991–2020 normals.`,
  };
}

export function monthCopy(month: number, lang: Lang): MonthCopy {
  const ko = lang === "ko";
  const m = monthName(month, lang);
  const rows = ranked(month, lang);
  const good = mildOf(month, lang);
  const dryCount = good.filter((r) => r.rain <= DRY_RAIN).length;
  const driest = good[0];
  const wettest = rows[rows.length - 1];

  const facts = ko
    ? `${CITY_COUNT}곳 중 ${dryCount}곳이 ${m}에 주당 비 ${DRY_RAIN}일 이하로 맑아요. 가장 건조한 곳은 ${cityLabel(
        driest.city,
        lang
      )}, 주당 비 ${monthRain(driest.rain, lang)}이에요. 반대로 ${withJosa(wettest.city.ko, "은", "는")} 주당 비 ${monthRain(
        wettest.rain,
        lang
      )}로 이 달이 우기예요.`
    : `${dryCount} of ${CITY_COUNT} destinations stay at ${DRY_RAIN} rainy days a week or fewer in ${m}; ${cityLabel(
        driest.city,
        lang
      )} is the driest (${monthRain(driest.rain, lang)}). At the other end, ${cityLabel(
        wettest.city,
        lang
      )} gets ${monthRain(wettest.rain, lang)} — ${m} is its wet season.`;

  return {
    h1: ko
      ? `${m} 해외여행지 추천 — 비 적고 맑은 곳 ${TOP_N}곳`
      : `Best places to visit in ${m} for sunny weather`,
    intro: ko
      ? `${m}에 비가 가장 적은 해외여행지 ${TOP_N}곳이에요. ${CITY_COUNT}개 도시의 ${m} 주간 평균을 NASA 10년 관측과 WMO 30년 평년값으로 비교했어요. ${
          SEASON_KO[month]
        }`
      : `The ${TOP_N} destinations with the fewest rainy days in ${m}, out of the ${CITY_COUNT} this site tracks — weekly averages from 10 years of NASA data and WMO 1991–2020 normals. ${
          SEASON_EN[month]
        }`,
    facts,
    listTitle: ko ? `비 오는 날이 가장 적은 ${TOP_N}곳` : `The ${TOP_N} driest destinations in ${m}`,
    listNote: ko
      ? `주당 비 오는 날이 적은 순, 같으면 강수량이 적은 순이에요. 낮 최고 35.5°C 이상이거나 5°C 아래인 곳은 맑아도 여행하기 좋은 때가 아니라서 뺐어요.`
      : `Ranked by rainy days a week, then by rainfall; the week beside each city is its clearest one that month. Places whose daytime high stays under 5°C or reaches 35.5°C are left out — dry is not the same as a good trip.`,
    regionTitle: ko ? `${m}, 권역별로 보면` : `${m} by region`,
    monthsTitle: ko ? "다른 달 보기" : "Other months",
    allDestinations: ko ? `${CITY_COUNT}개 여행지 전체 보기` : `Browse all ${CITY_COUNT} destinations`,
    openCity: ko ? "52주 날씨와 가장 맑은 주간 보기" : "52-week weather and clearest week",
  };
}

/** the clearest week of the month, as the row prints it: `2월 2주` · `Feb W2` */
export function rowWeek(row: MonthCity, lang: Lang): string {
  return weekName(row.week, lang);
}
