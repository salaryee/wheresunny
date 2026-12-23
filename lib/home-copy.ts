import type { Lang } from "./types";

/**
 * The home screen's copy, in the words the brief fixed. Kept in one place so the
 * Korean and English versions stay the same shape — a section that exists in one
 * language exists in the other.
 */

export type Chip = { slug: string; label: string };

export type HomeCopy = {
  /** the two-line hero headline: `비 오는 주간 피해,` / `가장 맑을 때 떠나요.` (v7, 2026-12-23) */
  heroTitleLine1: string;
  heroTitleLine2: string;
  /** the one-line promise under the title: `지난 10년 날씨로 고른 여행 최적기` */
  heroSub: string;
  /** v8 (2026-12-23) 글로벌 통합 검색 캡슐 — 어디로(검색 입력) · 언제(선택) · 확인 */
  capsuleAria: string;
  wherePlaceholder: string;
  whenOptional: string;
  searchGo: string;
  /** 캡슐 아래 작은 출발지 버튼: `출발: 서울 ⌄` · `From: New York ⌄` */
  originShort: (name: string) => string;
  /** 캡슐 바로 아래 빠른 선택 칩 (v8: 방콕·다낭·발리 스미냑·도쿄 / Bangkok·Tokyo·Bali·Paris) */
  quickChips: Chip[];
  /** 인기 티커 아래·연휴 섹션 위 구분 라벨: `아직 갈 곳을 못 정하셨나요?` */
  heroSkyDivider: string;
  /** 비 잦은 주간 판정 카드의 보조 링크: `상세 보기` · `See details` */
  verdictDetailLink: string;
  /** 맨 위 문장형 카드: `[서울 ⌄] 에서 [도시 검색 🔍] 떠난다면` · `From [New York ⌄] to [Search city 🔍]` */
  destSentenceAria: string;
  /** EN only — the word before the departure chip (`From`) */
  destSentenceFrom: string;
  /** the word between the departure and destination chips (`에서` · `to`) */
  destSentenceThen: string;
  /** the tail that closes the question — KO `떠난다면, 비 올까요?` · EN `, will it rain?` */
  destSentenceTail: string;
  /** the gold destination chip's label (`도시 검색` · `Search city`) */
  destSearchLabel: string;
  destSearchAria: string;
  /** v6 hero sentence (2026-12-23): `[서울 ⌄] 에서 [언제 ⌄] [어디로 ⌄] 떠난다면` — the two new chips */
  whenChipLabel: string;
  whereChipLabel: string;
  whenAria: string;
  whereAria: string;
  /** the `언제` bottom sheet: `미정 / 1월~12월` 4×3 */
  whenSheetTitle: string;
  whenSheetSub: string;
  whenUnset: string;
  /** ② 언제만 정해진 사람: `{M}월 가기 좋은 곳 {n}곳 · 비 잦은 곳 {m}곳 보기` */
  monthSummary: (month: string, good: number, warn: number) => string;
  /** ③ 1초 판정 카드 — one line of title, one line of real figures, one link */
  verdictAria: string;
  verdictRainyTitle: (city: string, month: string) => string;
  verdictGoodTitle: (city: string, month: string) => string;
  verdictMidTitle: (city: string, month: string) => string;
  verdictStats: (rain: string, hi: string) => string;
  verdictRainyAlt: (bestMonth: string, bestRain: string) => string;
  verdictGoodLink: (month: string) => string;
  verdictMidLink: (bestMonth: string) => string;
  verdictReset: string;
  /** 다가오는 연휴: 가까운 3개만 보이고 `나머지 연휴 7개 보기`로 나머지를 펼침 */
  holidayShowMore: (n: number) => string;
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
  /** the three standalone sections' headings and one-line subtitles (2026-12-23: no tabs, no `언제 가세요?`) */
  sectionHolidayTitle: string;
  sectionHolidaySub: string;
  sectionPtoTitle: string;
  sectionPtoSub: string;
  /** `몇 월에 떠나세요?` — the monthly section's question */
  sectionMonthTitle: string;
  /** `가기 좋은 곳, 피할 곳 한눈에 봐요.` */
  sectionMonthSub: string;
  /** the two contrast blocks of the monthly section */
  monthWarnGood: string;
  monthWarnBad: string;
  /** the warning row's one key figure: `비 4.3일` · `4.3 rainy days/wk` */
  monthWarnDays: (rain: number) => string;
  /** the clearer month link on a warning row: `대신 9월 →` · `Try Sep →` */
  monthWarnAlt: (bestMonth: string) => string;
  /** the warning column's one-line note for a month with no rainy-season trap */
  monthWarnNone: string;
  /** each section's footer toggle: 5/6 by default → 12 */
  showMore: string;
  showLess: string;
  /** 다가오는 연휴: 시간순 전체 연휴 아코디언 (2026-12-23 홀리데이 순위 막대 시안) */
  holidayListAria: string;
  /** 접힌 연휴 행의 날짜 줄: `12/25–27 · 3일` · `Dec 25–27 · 3d` */
  holidayRowMeta: (span: string, days: number) => string;
  /** 접힌 연휴 행 우측 1위 미리보기의 머리말: `1위` · `#1` */
  holidayTopRank: string;
  /** 펼친 연휴의 가로 막대 순위표 aria */
  holidayBarsAria: (label: string) => string;
  /** 막대 오른쪽 아래 보조 줄: `종합 87점 · 낮 31°` · `Score 87 · 88°` (v7, 2026-12-23) */
  holidayScoreHigh: (score: number, deg: number) => string;
  /** 점수의 뜻을 알려주는 title/aria — lib/reco.ts의 60/25/15 공식 */
  holidayScoreTitle: (score: number) => string;
  /** `다가오는 연휴` 제목 오른쪽 끝의 점진적 공개 버튼 글자: `기준` · `Ranking` (ⓘ 아이콘은 버튼이 그린다) */
  holidayCriteriaButton: string;
  /** 기준 버튼의 title/aria: `추천 기준 보기` · `See how places are ranked` */
  holidayCriteriaAria: string;
  /** 기준 바텀시트의 제목: `추천 기준` · `Ranking criteria` */
  holidayCriteriaTitle: string;
  /** 기준 바텀시트 3줄 — 가중치 · 자격 가드 · 비행시간 추정 */
  holidayCriteriaWeights: string;
  holidayCriteriaGuard: string;
  holidayCriteriaFlight: string;
  /** 다가오는 연휴 1~5위 행 왼쪽 부제의 1줄 이유 태그: 인기·거리·유형 근거 + `약 X시간`
   *  (`인기 · 약 5.5시간` · `Popular · ~5.5h`) — 오른쪽 `비 X.X일 · 낮 Y°`와 겹치지 않게
   *  날씨 사실은 넣지 않는다 */
  holidayReason: {
    /** 가깝고 이름난 곳 (비행 3시간 이내 · fame 2.7+) — `가까운 인기 · 약 2.6시간` */
    nearPopular: string;
    /** 가까운 곳 (비행 3시간 이내) — `가까운 거리 · 약 X시간` */
    nearby: string;
    /** 이름난 곳 (fame 2.95+) — `인기 · 약 5.5시간` */
    popular: string;
    /** 휴양지 (해변·리조트·섬) — `휴양 추천 · 약 5.5시간` */
    resort: string;
    /** 유형 균형 슬롯으로 들어온 곳 — `휴양·도시 균형 · 약 X시간` */
    balance: string;
    /** 앞의 근거 뒤에 붙는 비행시간: `약 5.5시간` · `~5.5h` (호출부가 ` · `를 붙인다) */
    hours: (hours: string) => string;
    /** 비행시간이 순위를 만든 곳: `비행 약 3.6시간` · `~3.6h flight` */
    flight: (hours: string) => string;
  };
  holidayRain: (rain: number) => string;
  /** 순위 행 오른쪽 위의 핵심 사실(굵게): `비 0.2일` · `0.2d rain` (v7, 2026-12-23) */
  holidayRainShort: (rain: number) => string;
  holidayHigh: (deg: number) => string;
  holidayDelta: (originName: string, rainDelta: number, hiDelta: number) => string;
  /** the per-city green badge beside the key numbers (맑음 · Sunny) */
  holidaySunny: string;
  /** 황금연휴 mode: 연차 일수 칩 · 황금연휴 선택 줄 · 안내 */
  ptoChoose: string;
  /** the one-line leave-budget filter: `1일 · 4일+` · `+1d · 4d+` */
  ptoOptions: string[];
  ptoBreakAria: string;
  ptoEmpty: string;
  /** one accordion row: left bold title `추석 · 6일 휴가`, right the no.1 city preview `1위 🇻🇳 다낭` */
  ptoRowTitle: (breakName: string, days: number) => string;
  /** nothing meets the budget's minimum (US +2d → no 6+ day break) */
  ptoEmptyFor: (leaveDays: number, minDays: number) => string;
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
  /** 월별 mode: 기간 칩 · 달 선택 · 추천 행 */
  vacationChooseLength: string;
  vacationChooseMonth: string;
  /** 한 줄 문장형 선택: `[1월 ⌄] 에 [3~4일 ⌄] 떠난다면` · `[Jan ⌄] for [3–4 days ⌄]` */
  vacationChoose: string;
  vacationSentenceAfterMonth: string;
  vacationSentenceTail: string;
  /** 달 선택 바텀시트 */
  monthSheetTitle: string;
  monthSheetSub: string;
  /** 기간 선택 바텀시트 */
  tierSheetTitle: string;
  tierSheetSub: string;
  /** label + desc: `3~4일 (단거리 추천)` */
  vacationTiers: { id: "short" | "mid" | "long"; label: string; desc: string; hint: string }[];
  /** 하단 월별 전체 순위 보기 링크 칩 줄 */
  monthRankTitle: string;
  monthRankSub: string;
  trust: string;
  /** toss-flat 한 줄 고지 (출처만 담은 12px 한 줄) */
  trustShort: string;
  places: (n: number) => string;
};

const KO: HomeCopy = {
  heroTitleLine1: "비 오는 주간 피해,",
  heroTitleLine2: "가장 맑을 때 떠나요.",
  heroSub: "지난 10년 날씨로 고른 여행 최적기",
  capsuleAria: "도시와 떠나는 달을 골라 1초 판정 받기",
  wherePlaceholder: "어디로 떠나세요?",
  whenOptional: "언제 (선택)",
  searchGo: "확인",
  originShort: (name) => `출발: ${name}`,
  quickChips: [
    { slug: "bangkok", label: "방콕" },
    { slug: "da-nang", label: "다낭" },
    { slug: "bali-seminyak", label: "발리 스미냑" },
    { slug: "tokyo", label: "도쿄" },
  ],
  heroSkyDivider: "아직 갈 곳을 못 정하셨나요?",
  verdictDetailLink: "상세 보기",
  destSentenceAria: "출발지와 떠나는 달, 목적지 선택",
  destSentenceFrom: "",
  destSentenceThen: "에서",
  destSentenceTail: "떠난다면, 비 올까요?",
  destSearchLabel: "도시 검색",
  destSearchAria: "목적지 도시 검색",
  whenChipLabel: "언제",
  whereChipLabel: "어디로",
  whenAria: "떠나는 달 선택",
  whereAria: "목적지 도시 검색",
  whenSheetTitle: "언제 떠나세요?",
  whenSheetSub: "달을 고르면 추천이 바로 바뀌어요.",
  whenUnset: "아직 미정",
  monthSummary: (month, good, warn) => `${month} 가기 좋은 곳 ${good}곳 · 비 잦은 곳 ${warn}곳 보기`,
  verdictAria: "1초 판정 결과",
  verdictRainyTitle: (city, month) => `${city} · ${month}은 비가 잦아요`,
  verdictGoodTitle: (city, month) => `${city} · ${month}은 가기 좋아요`,
  verdictMidTitle: (city, month) => `${city} · ${month}은 무난해요`,
  verdictStats: (rain, hi) => `주당 비 ${rain}일 · 낮 ${hi}°`,
  verdictRainyAlt: (bestMonth, bestRain) => `대신 ${bestMonth} 추천 (비 ${bestRain}일)`,
  verdictGoodLink: (month) => `${month} 상세 보기`,
  verdictMidLink: (bestMonth) => `가장 맑은 ${bestMonth} 비교`,
  verdictReset: "다시 고르기",
  holidayShowMore: (n) => `나머지 연휴 ${n}개 보기`,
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
  sectionHolidayTitle: "다가오는 연휴",
  sectionHolidaySub: "날씨·인기·거리를 종합해 순위를 매겼어요.",
  sectionPtoTitle: "연차로 만드는 황금연휴",
  sectionPtoSub: "연휴를 누르면 가장 맑은 도시가 나와요.",
  sectionMonthTitle: "몇 월에 떠나세요?",
  sectionMonthSub: "가기 좋은 곳, 피할 곳 한눈에 봐요.",
  monthWarnGood: "✓ 지금 가기 좋아요",
  monthWarnBad: "⚠ 이 달은 비가 잦아요",
  monthWarnDays: (rain) => `비 ${rain.toFixed(1)}일`,
  monthWarnAlt: (bestMonth) => `대신 ${bestMonth} →`,
  monthWarnNone: "이 달은 비가 잦은 곳이 적어요",
  showMore: "더 보기",
  showLess: "접기",
  holidayListAria: "다가오는 연휴 전체 목록",
  holidayRowMeta: (span, days) => `${span} · ${days}일`,
  holidayTopRank: "1위",
  holidayBarsAria: (label) => `${label} 날씨 좋은 곳 순위`,
  holidayScoreHigh: (score, deg) => `종합 ${score}점 · 낮 ${deg}°`,
  holidayScoreTitle: (score) => `종합 ${score}점 (날씨 60% · 인기·거리 25% · 휴양/도시 균형 15%)`,
  holidayCriteriaButton: "기준",
  holidayCriteriaAria: "추천 기준 보기",
  holidayCriteriaTitle: "추천 기준",
  holidayCriteriaWeights: "날씨 60% · 인기·거리 25% · 휴양/도시 균형 15%",
  holidayCriteriaGuard: "비가 잦은 곳(🌧️·날씨 60점 미만)은 1위에서 제외해요.",
  holidayCriteriaFlight: "비행시간은 출발지 기준 직선거리 추정치예요.",
  holidayReason: {
    nearPopular: "가까운 인기",
    nearby: "가까운 거리",
    popular: "인기",
    resort: "휴양 추천",
    balance: "휴양·도시 균형",
    hours: (hours) => `약 ${hours}시간`,
    flight: (hours) => `비행 약 ${hours}시간`,
  },
  holidayRain: (rain) => `비 ${rain.toFixed(1).replace(/\.0$/, "")}일`,
  holidayRainShort: (rain) => `비 ${rain.toFixed(1).replace(/\.0$/, "")}일`,
  holidayHigh: (deg) => `낮 ${deg}°`,
  holidayDelta: (originName, rainDelta, hiDelta) => {
    const rain = rainDelta <= -0.3 ? `${originName}보다 비 덜 오고` : rainDelta >= 0.3 ? `${originName}보다 비 잦고` : "";
    const temp = hiDelta >= 1 ? `+${hiDelta}° 따뜻` : hiDelta <= -1 ? `${hiDelta}° 추움` : "체감 비슷";
    if (rain) return `${rain} ${temp}`;
    return temp === "체감 비슷" ? temp : `체감 ${temp}`;
  },
  holidaySunny: "맑음",
  ptoChoose: "연차 일수 선택",
  ptoOptions: ["연차 1일 → 4일+", "연차 2일 → 6일+", "연차 3일 → 8일+"],
  ptoBreakAria: "황금연휴 목록",
  ptoEmpty: "이 나라 공휴일에는 연차를 더할 연휴가 아직 없어요",
  ptoRowTitle: (breakName, days) => `${breakName} · ${days}일 휴가`,
  ptoEmptyFor: (leaveDays, minDays) => `연차 ${leaveDays}일로 ${minDays}일 이상 쉬는 연휴가 없어요. 다른 연차를 골라보세요.`,
  timingTitle: "1년 날씨 타이밍",
  legend: ["맑음", "보통", "비 잦음"],
  legendNote: "칸 하나가 한 달 · 누르면 가장 맑은 주간",
  dry: "추천 주간",
  wet: "우기 주의",
  even: (band) => `연중 강수 고른 편 (${band})`,
  dryBadge: (span) => `${span} 가장 맑음`,
  leastRainBadge: (span) => `${span} 비 가장 적음`,
  seeDetail: "52주 상세 보기",
  vacationChooseLength: "휴가 기간 선택",
  vacationChooseMonth: "휴가 달 선택",
  vacationChoose: "떠나는 달과 기간 선택",
  vacationSentenceAfterMonth: "에",
  vacationSentenceTail: "떠난다면",
  monthSheetTitle: "떠나는 달",
  monthSheetSub: "원하는 달을 골라 보세요.",
  tierSheetTitle: "여행 기간",
  tierSheetSub: "기간에 맞는 거리로 추려요.",
  vacationTiers: [
    { id: "short", label: "3~4일", desc: "단거리 추천", hint: "가까운 동아시아·동남아로 가볍게 좋아요" },
    { id: "mid", label: "5~6일", desc: "근·중거리", hint: "오세아니아·중동까지 여유 있게 좋아요" },
    { id: "long", label: "7일+", desc: "장거리 포함", hint: "멀리 유럽·미주까지 떠나기 좋아요" },
  ],
  monthRankTitle: "월별 비 덜 오는 도시 보기",
  monthRankSub: "1월부터 12월까지, 달마다 비가 덜 오는 도시 순위예요",
  trust:
    "WhereSunny는 100% 기상 예보가 아닌, NASA POWER 최근 10년(2016–2025) 일별 강수 데이터와 WMO 30년 기후 평년값(1991–2020)을 기반으로 비 맞을 확률이 낮은 주간을 안내합니다.",
  trustShort: "NASA POWER 최근 10년(2016–2025) 평년값 기반 · 예보가 아닌 참고용 확률이에요",
  places: (n) => `${n}개 도시 전체 보기`,
};

const EN: HomeCopy = {
  heroTitleLine1: "Skip the rainy weeks.",
  heroTitleLine2: "Travel when it’s clearest.",
  heroSub: "10 years of weather data, one clear answer",
  capsuleAria: "Pick a city and travel month for a one-second verdict",
  wherePlaceholder: "Where to?",
  whenOptional: "When (optional)",
  searchGo: "Go",
  originShort: (name) => `From: ${name}`,
  quickChips: [
    { slug: "bangkok", label: "Bangkok" },
    { slug: "tokyo", label: "Tokyo" },
    { slug: "bali-seminyak", label: "Bali" },
    { slug: "paris", label: "Paris" },
  ],
  heroSkyDivider: "Still deciding where to go?",
  verdictDetailLink: "See details",
  destSentenceAria: "Choose departure, travel month and destination",
  destSentenceFrom: "From",
  destSentenceThen: "to",
  destSentenceTail: ", will it rain?",
  destSearchLabel: "Search city",
  destSearchAria: "Search destination city",
  whenChipLabel: "When",
  whereChipLabel: "Where",
  whenAria: "Choose travel month",
  whereAria: "Search destination city",
  whenSheetTitle: "When are you going?",
  whenSheetSub: "Pick a month — the picks below change at once.",
  whenUnset: "Not decided yet",
  monthSummary: (month, good, warn) => `${month}: ${good} good picks · ${warn} rainy spots`,
  verdictAria: "One-second verdict",
  verdictRainyTitle: (city, month) => `${city} · ${month} is rainy`,
  verdictGoodTitle: (city, month) => `${city} · ${month} is a great month`,
  verdictMidTitle: (city, month) => `${city} · ${month} is okay`,
  verdictStats: (rain, hi) => `${rain} rainy days/wk · high ${hi}°`,
  verdictRainyAlt: (bestMonth, bestRain) => `Try ${bestMonth} instead (rain ${bestRain}d)`,
  verdictGoodLink: (month) => `See ${month} details`,
  verdictMidLink: (bestMonth) => `Compare the clearest month (${bestMonth})`,
  verdictReset: "Pick again",
  holidayShowMore: (n) => `Show ${n} more holidays`,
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
  sectionHolidayTitle: "Upcoming holidays",
  sectionHolidaySub: "Ranked by weather, popularity, and flight time.",
  sectionPtoTitle: "Long breaks with PTO",
  sectionPtoSub: "Tap a break to see the sunniest places.",
  sectionMonthTitle: "Which month are you traveling?",
  sectionMonthSub: "See where to go and where to skip.",
  monthWarnGood: "✓ Good to go",
  monthWarnBad: "⚠ Rainier this month",
  monthWarnDays: (rain) => `${rain.toFixed(1)} rainy days/wk`,
  monthWarnAlt: (bestMonth) => `Try ${bestMonth} →`,
  monthWarnNone: "Few rainy spots to skip this month",
  showMore: "Show more",
  showLess: "Show less",
  holidayListAria: "All upcoming holidays",
  holidayRowMeta: (span, days) => `${span} · ${days}d`,
  holidayTopRank: "#1",
  holidayBarsAria: (label) => `Best weather for ${label}`,
  holidayScoreHigh: (score, deg) => `Score ${score} · ${deg}°`,
  holidayScoreTitle: (score) => `Score ${score}/100 (weather 60% · popularity & flight time 25% · style balance 15%)`,
  holidayCriteriaButton: "Ranking",
  holidayCriteriaAria: "See how places are ranked",
  holidayCriteriaTitle: "Ranking criteria",
  holidayCriteriaWeights: "Weather 60% · Popularity & flight time 25% · Style balance 15%",
  holidayCriteriaGuard: "Rainy-season or <60 weather cities are never ranked #1.",
  holidayCriteriaFlight: "Flight time is an estimate from straight-line distance.",
  holidayReason: {
    nearPopular: "Close pick",
    nearby: "Nearby",
    popular: "Popular",
    resort: "Beach pick",
    balance: "Balanced pick",
    hours: (hours) => `~${hours}h`,
    flight: (hours) => `~${hours}h flight`,
  },
  holidayRain: (rain) => `${rain.toFixed(1).replace(/\.0$/, "")} rainy ${rain.toFixed(1).replace(/\.0$/, "") === "1" ? "day" : "days"}`,
  holidayRainShort: (rain) => `${rain.toFixed(1).replace(/\.0$/, "")}d rain`,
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
  holidaySunny: "Sunny",
  ptoChoose: "Choose days off",
  ptoOptions: ["+1d → 4d+", "+2d → 6d+", "+3d → 8d+"],
  ptoBreakAria: "Golden breaks",
  ptoEmpty: "No public-holiday breaks to extend for this country yet",
  ptoRowTitle: (breakName, days) => `${breakName} · ${days}-day break`,
  ptoEmptyFor: (leaveDays, minDays) => `No ${minDays}+ day breaks with ${leaveDays} ${leaveDays === 1 ? "day" : "days"} off. Try another option.`,
  timingTitle: "Weather timing across the year",
  legend: ["Dry", "Mixed", "Rainy"],
  legendNote: "1 bar = 1 month · tap a city",
  dry: "Driest",
  wet: "Rainy season",
  even: (band) => `Rain stays even all year (${band})`,
  dryBadge: (span) => `Sunniest ${span}`,
  leastRainBadge: (span) => `Driest ${span}`,
  seeDetail: "See all 52 weeks",
  vacationChooseLength: "Choose trip length",
  vacationChooseMonth: "Choose a month",
  vacationChoose: "Choose month and trip length",
  vacationSentenceAfterMonth: "for",
  vacationSentenceTail: "",
  monthSheetTitle: "Which month?",
  monthSheetSub: "Pick any month to see.",
  tierSheetTitle: "Trip length",
  tierSheetSub: "Matched to your trip length.",
  vacationTiers: [
    { id: "short", label: "3–4 days", desc: "Short trips", hint: "Easy short trips nearby" },
    { id: "mid", label: "5–6 days", desc: "Medium-haul", hint: "Medium-haul spots open up" },
    { id: "long", label: "7+ days", desc: "Long-haul included", hint: "Anywhere, long-haul included" },
  ],
  monthRankTitle: "Driest cities by month",
  monthRankSub: "The driest cities for every month, January to December",
  trust:
    "WhereSunny is a historical probability guide—not a guaranteed forecast—powered by 10 years of daily NASA POWER data (2016–2025) and 30-year WMO climate normals (1991–2020).",
  trustShort: "10 years of NASA POWER normals (2016–2025) — a guide, not a forecast",
  places: (n) => `Browse all ${n} cities`,
};

export function homeCopy(lang: Lang): HomeCopy {
  return lang === "ko" ? KO : EN;
}
