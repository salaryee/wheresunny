import type { Lang } from "./types";

/**
 * The home screen's copy, in the words the brief fixed. Kept in one place so the
 * Korean and English versions stay the same shape — a section that exists in one
 * language exists in the other.
 */

export type Chip = { slug: string; label: string };

export type HomeCopy = {
  /** the question, on its own line */
  heroTitleLead: string;
  /** what we answer, on the lines below it */
  heroTitleRest: string;
  heroSub: string;
  searchPlaceholder: string;
  searchHint: string;
  searchEmpty: string;
  searchPick: string;
  /** the one-tap destinations under the search box */
  chips: Chip[];
  /** `☀️ 최적기: 2월 3주 ~ 4월 2주` */
  bestTime: string;
  originPrefix: string;
  originAria: string;
  /** the holiday card under the hero: 제목 · 행 문구 */
  holidayTitle: string;
  holidayRain: (rain: number) => string;
  holidayHigh: (deg: number) => string;
  holidayDelta: (originName: string, rainDelta: number, hiDelta: number) => string;
  timingTitle: string;
  legend: string[];
  legendNote: string;
  dry: string;
  wet: string;
  even: (band: string) => string;
  /** `2~4월 가장 맑음` — the green badge, for a year with at least one green month */
  dryBadge: (span: string) => string;
  /** `2~4월 비 가장 적음` — the slate badge, for a year with no green month (London, Paris) */
  leastRainBadge: (span: string) => string;
  seeDetail: string;
  reverseTitle: string;
  reverseSub: string;
  reverseHead: (month: string) => string;
  reverseHint: string;
  /** `더보기 (6/24)` — how many are shown now, of how many the month has */
  reverseMore: (shown: number, total: number) => string;
  reverseLess: string;
  trust: string;
  places: (n: number) => string;
};

const KO: HomeCopy = {
  heroTitleLead: "어디로 떠나시나요?",
  heroTitleRest: "비 안 오는 주간부터 알려드릴게요",
  heroSub: "과거 10년 기상 데이터로 1년을 52주로 분석해 여행 중 비 맞을 확률이 가장 낮은 시기를 찾아드려요.",
  searchPlaceholder: "도시나 나라 검색 (예: 다낭, 방콕, 발리, 도쿄)",
  searchHint: "도시 이름 일부만 쳐도 바로 찾아드려요",
  searchEmpty: "찾는 도시가 없어요. 다른 이름으로 검색해 보세요.",
  searchPick: "검색 결과",
  chips: [
    { slug: "da-nang", label: "다낭" },
    { slug: "bangkok", label: "방콕" },
    { slug: "bali-seminyak", label: "발리" },
    { slug: "nha-trang", label: "나트랑" },
    { slug: "tokyo", label: "도쿄" },
    { slug: "fukuoka", label: "후쿠오카" },
    { slug: "guam", label: "괌" },
    { slug: "paris", label: "파리" },
  ],
  bestTime: "최적기",
  originPrefix: "출발",
  originAria: "출발지 선택",
  holidayTitle: "다음 연휴에 가장 맑은 곳",
  holidayRain: (rain) => `비 ${rain.toFixed(1).replace(/\.0$/, "")}일`,
  holidayHigh: (deg) => `낮 ${deg}°`,
  holidayDelta: (originName, rainDelta, hiDelta) => {
    const rain = rainDelta <= -0.3 ? `${originName}보다 맑고` : rainDelta >= 0.3 ? `${originName}보다 비 잦고` : "";
    const temp = hiDelta >= 1 ? `+${hiDelta}° 따뜻` : hiDelta <= -1 ? `${hiDelta}° 추움` : "체감 비슷";
    if (rain) return `${rain} ${temp}`;
    return temp === "체감 비슷" ? temp : `체감 ${temp}`;
  },
  timingTitle: "주요 여행지 1년 날씨 타이밍",
  legend: ["맑음", "보통", "비 잦음"],
  legendNote: "칸 하나가 한 달 · 누르면 가장 맑은 주간",
  dry: "추천 주간",
  wet: "우기 주의",
  even: (band) => `연중 강수 고른 편 (${band})`,
  dryBadge: (span) => `${span} 가장 맑음`,
  leastRainBadge: (span) => `${span} 비 가장 적음`,
  seeDetail: "52주 상세 보기",
  reverseTitle: "휴가 날짜는 정해졌는데 어디 갈지 고민이라면?",
  reverseSub: "달을 고르면 그달이 가장 맑고 쾌적한 도시를 보여드려요.",
  reverseHead: (month) => `${month}에 가장 맑은 곳`,
  reverseHint: "쾌적도와 그달의 계절 변화를 함께 본 순위예요 · 누르면 그 달 가장 맑은 주간으로 가요",
  reverseMore: (shown, total) => `더보기 (${shown}/${total})`,
  reverseLess: "접기",
  trust:
    "WhereSunny는 100% 기상 예보가 아닌, NASA POWER 최근 10년(2016–2025) 일별 강수 데이터와 WMO 30년 기후 평년값(1991–2020)을 기반으로 비 맞을 확률이 낮은 주간을 안내합니다.",
  places: (n) => `${n}개 도시 전체 보기`,
};

const EN: HomeCopy = {
  heroTitleLead: "Pick your destination.",
  heroTitleRest: "We'll find the driest weeks.",
  heroSub: "52-week rainfall analysis from 10 years of NASA data so you book when rain is least likely.",
  searchPlaceholder: "Search a city or country (e.g., Bangkok, Bali, Tokyo)",
  searchHint: "Part of a name is enough",
  searchEmpty: "No destination matches that. Try another name.",
  searchPick: "Results",
  chips: [
    { slug: "bangkok", label: "Bangkok" },
    { slug: "bali-seminyak", label: "Bali" },
    { slug: "tokyo", label: "Tokyo" },
    { slug: "da-nang", label: "Da Nang" },
    { slug: "paris", label: "Paris" },
    { slug: "cancun", label: "Cancún" },
    { slug: "rome", label: "Rome" },
    { slug: "honolulu", label: "Honolulu" },
  ],
  bestTime: "Best time",
  originPrefix: "From",
  originAria: "Choose departure city",
  holidayTitle: "Sunniest places for your next holiday",
  holidayRain: (rain) => `${rain.toFixed(1).replace(/\.0$/, "")} rainy ${rain.toFixed(1).replace(/\.0$/, "") === "1" ? "day" : "days"}`,
  holidayHigh: (deg) => `${deg}°`,
  // One line at 360 px: rain · temp · feels-like, each card the same shape as the Korean one.
  // "drier, +24° warmer than Los Angeles" runs past the card edge, so the line keeps the
  // feels-like difference and names the departure city once.
  holidayDelta: (originName, rainDelta, hiDelta) => {
    const temp = hiDelta >= 1 ? `+${hiDelta}° warmer` : hiDelta <= -1 ? `${hiDelta}° cooler` : "";
    if (temp) return `${temp} than ${originName}`;
    return rainDelta <= -0.3
      ? `drier than ${originName}`
      : rainDelta >= 0.3
        ? `wetter than ${originName}`
        : "about the same feel";
  },
  timingTitle: "Annual Dry-Season Timing by Destination",
  legend: ["Dry", "Mixed", "Rainy"],
  legendNote: "1 bar = 1 month · tap a city",
  dry: "Driest",
  wet: "Rainy season",
  even: (band) => `Rain stays even all year (${band})`,
  dryBadge: (span) => `Sunniest ${span}`,
  leastRainBadge: (span) => `Driest ${span}`,
  seeDetail: "See all 52 weeks",
  reverseTitle: "Already have dates? Find where it's driest",
  reverseSub: "Pick your month and see where it is sunniest and most comfortable then.",
  reverseHead: (month) => `Driest places in ${month}`,
  reverseHint: "Ranked by comfort and how dry that month is for each place · tap for its clearest week",
  reverseMore: (shown, total) => `Show more (${shown}/${total})`,
  reverseLess: "Show less",
  trust:
    "WhereSunny is a historical probability guide—not a guaranteed forecast—powered by 10 years of daily NASA POWER data (2016–2025) and 30-year WMO climate normals (1991–2020).",
  places: (n) => `Browse all ${n} cities`,
};

export function homeCopy(lang: Lang): HomeCopy {
  return lang === "ko" ? KO : EN;
}
