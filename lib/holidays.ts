import type { Lang } from "./types";

/**
 * The visitor's own public holidays, as the 52-week grid and the week screen need them.
 *
 * The JSON under public/data/holidays is built by scripts/fetch_holidays.py from
 * Nager.Date: per country, per year, per week (same Jan 1 bins the site uses), with
 * the day's local name, its English name, and a `long` flag for a 3+ day break that
 * includes a Friday or a Monday. Nothing is fetched from Nager at runtime.
 */

export type HolidayDay = { date: string; local: string; en: string; long: boolean };

/**
 * Destination countries with no holiday file under public/data/holidays (15 of the
 * 205 Nager.Date covers as of 2026-12-21). Screens never guess a local holiday for
 * them: the ±2-week card simply shows the departure country's holidays only.
 */
export const HOLIDAY_FILE_MISSING: ReadonlySet<string> = new Set([
  "AE", "AZ", "FJ", "GU", "IL", "IN", "JO", "LK", "MU", "MV", "MY", "NP", "QA", "TH", "TW",
]);
export type HolidayFile = {
  code: string;
  name: string;
  years: Record<string, Record<string, HolidayDay[]>>;
};

/** Korean names for the countries a Korean reader is most likely to arrive from */
const COUNTRY_KO: Record<string, string> = {
  KR: "한국", US: "미국", JP: "일본", GB: "영국", IE: "아일랜드", FR: "프랑스", DE: "독일",
  NL: "네덜란드", BE: "벨기에", ES: "스페인", PT: "포르투갈", IT: "이탈리아", GR: "그리스",
  CH: "스위스", AT: "오스트리아", CZ: "체코", HU: "헝가리", PL: "폴란드", SE: "스웨덴",
  NO: "노르웨이", DK: "덴마크", FI: "핀란드", TR: "튀르키예", AE: "아랍에미리트", QA: "카타르",
  SA: "사우디아라비아", IL: "이스라엘", EG: "이집트", ZA: "남아프리카공화국", IN: "인도",
  TH: "태국", VN: "베트남", PH: "필리핀", ID: "인도네시아", MY: "말레이시아", SG: "싱가포르",
  CN: "중국", TW: "대만", HK: "홍콩", AU: "호주", NZ: "뉴질랜드", CA: "캐나다", BR: "브라질",
  MX: "멕시코", AR: "아르헨티나", CL: "칠레", PE: "페루", CO: "콜롬비아", RU: "러시아",
  UA: "우크라이나", KZ: "카자흐스탄",
};

export function countryKo(code: string): string {
  return COUNTRY_KO[code] ?? code;
}

/** Natural English country names for holiday badges and chart legends (GB → UK, US → US) */
const COUNTRY_EN: Record<string, string> = {
  KR: "South Korea", US: "US", JP: "Japan", GB: "UK", IE: "Ireland", FR: "France", DE: "Germany",
  NL: "Netherlands", BE: "Belgium", ES: "Spain", PT: "Portugal", IT: "Italy", GR: "Greece",
  CH: "Switzerland", AT: "Austria", CZ: "Czechia", HU: "Hungary", PL: "Poland", SE: "Sweden",
  NO: "Norway", DK: "Denmark", FI: "Finland", TR: "Turkey", AE: "UAE", QA: "Qatar",
  SA: "Saudi Arabia", IL: "Israel", EG: "Egypt", ZA: "South Africa", IN: "India",
  TH: "Thailand", VN: "Vietnam", PH: "Philippines", ID: "Indonesia", MY: "Malaysia", SG: "Singapore",
  CN: "China", TW: "Taiwan", HK: "Hong Kong", AU: "Australia", NZ: "New Zealand", CA: "Canada", BR: "Brazil",
  MX: "Mexico", AR: "Argentina", CL: "Chile", PE: "Peru", CO: "Colombia", RU: "Russia",
  UA: "Ukraine", KZ: "Kazakhstan",
};

let EN_REGION_NAMES: Intl.DisplayNames | null | undefined;

export function countryEn(code: string): string {
  const upper = code.toUpperCase();
  if (COUNTRY_EN[upper]) return COUNTRY_EN[upper];
  if (EN_REGION_NAMES === undefined) {
    try {
      EN_REGION_NAMES = typeof Intl !== "undefined" && Intl.DisplayNames
        ? new Intl.DisplayNames(["en"], { type: "region" })
        : null;
    } catch {
      EN_REGION_NAMES = null;
    }
  }
  try {
    return EN_REGION_NAMES?.of(upper) || upper;
  } catch {
    return upper;
  }
}

/** 🇰🇷 from "KR" — a flag reads faster than a code in a badge */
export function flagOf(code: string): string {
  if (!/^[A-Za-z]{2}$/.test(code)) return "";
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

/** the weeks of one year that carry at least one holiday, for the 52-week grid */
export function holidayWeeksOfYear(file: HolidayFile | null, year: number): Set<number> {
  const out = new Set<number>();
  if (!file) return out;
  const weeks = file.years?.[String(year)];
  if (!weeks) return out;
  for (const [w, days] of Object.entries(weeks)) {
    if (days.length) out.add(Number(w));
  }
  return out;
}

export function holidaysInWeek(file: HolidayFile | null, year: number, week: number): HolidayDay[] {
  return file?.years?.[String(year)]?.[String(week)] ?? [];
}

/**
 * The short name of the holiday worth flagging in a week — for the ±2-week card's
 * badges and its one-line comment: "광복절 연휴" · "Independence Day".
 * Korean names are used only for Korean holidays; every other country's `en` name is
 * shown instead of the local-language string.
 */
export function holidayShortName(days: HolidayDay[], lang: Lang, code: string): { name: string; long: boolean } | null {
  if (!days.length) return null;
  const counts = new Map<string, { day: HolidayDay; n: number }>();
  for (const d of days) {
    const row = counts.get(d.local) ?? { day: d, n: 0 };
    row.n += 1;
    counts.set(d.local, row);
  }
  const repeated = [...counts.values()].filter((v) => v.n >= 2).sort((a, b) => b.n - a.n)[0];
  const longOne = days.find((d) => d.long);
  const chosen = repeated?.day ?? longOne ?? days[0];
  const long = Boolean(repeated) || Boolean(longOne);
  if (lang === "ko" && code === "KR") {
    const shortLocal = chosen.local === "설날" ? "설" : chosen.local;
    return { name: long ? `${shortLocal} 연휴` : shortLocal, long };
  }
  return { name: chosen.en || chosen.local, long };
}

/** the one line a week card shows: "한국 연휴 겹침 · 설 연휴" / "US long weekend · Memorial Day" */
export function holidayNotice(
  days: HolidayDay[],
  lang: Lang,
  code: string
): { title: string; sub: string } | null {
  if (!days.length) return null;

  // a holiday that repeats inside the week is the multi-day kind: 설날, 추석, Golden Week
  const counts = new Map<string, { day: HolidayDay; n: number }>();
  for (const d of days) {
    const row = counts.get(d.local) ?? { day: d, n: 0 };
    row.n += 1;
    counts.set(d.local, row);
  }
  const repeated = [...counts.values()].filter((v) => v.n >= 2).sort((a, b) => b.n - a.n)[0];
  const longOne = days.find((d) => d.long);
  const chosen = repeated?.day ?? longOne ?? days[0];
  const isLong = Boolean(repeated) || Boolean(longOne);

  // "설날 연휴" is not how anyone says it; "설 연휴" is
  const shortLocal = chosen.local === "설날" ? "설" : chosen.local;
  if (lang === "ko") {
    const label = isLong ? `${shortLocal} 연휴` : shortLocal;
    const who = countryKo(code);
    return {
      title: isLong ? `${who} 연휴 겹침 · ${label}` : `${who} 공휴일 · ${label}`,
      sub: isLong
        ? "연휴라 항공권·숙소가 붐빌 수 있어요. 일정과 요금을 미리 확인해 보세요."
        : "이 주에 공휴일이 있어요. 항공권·숙소가 평소보다 붐빌 수 있어요.",
    };
  }
  const label = chosen.en;
  const who = countryEn(code);
  return {
    title: `${who} ${isLong ? "long weekend" : "holiday"} · ${label}`,
    sub: "Flights and hotels fill up around this holiday — book early or shift the week.",
  };
}
