import type { Lang } from "./types";
import { withJosa } from "./v3";

/**
 * The city screen's words, in one place.
 *
 * Every line is about what the reader gets from the week: when it is dry, what
 * the week costs them in rain, what to pack, and the one line they can send to
 * whoever they are travelling with. Numbers are always the 10-year weekly
 * normals the dataset carries — never an estimate.
 */
const COPY = {
  ko: {
    compare: "+ 다른 도시 비교",
    compareAria: "다른 도시와 비교",
    compareCta: "다른 도시와 날씨 비교하기 →",
    compareChip: (name: string) => `${name} 비교`,
    timingTitle: "언제 가면 좋을까요?",
    timingSub: "맑은 때, 한산한 때, 피할 때 — 세 가지만 골랐어요",
    cardSunny: "가장 맑은 주간",
    cardQuiet: "맑고 한산한 주간",
    cardWet: "비 잦은 우기",
    cardSunnyAria: (span: string, rain: string) => `가장 맑은 주간 ${span} · ${rain}`,
    cardQuietAria: (span: string) => `맑고 한산한 주간 ${span}`,
    cardWetAria: (span: string) => `비 잦은 우기 ${span}`,
    chartTitle: "1년 52주, 비 오는 주",
    chartSub: "주간을 누르면 그 주 날짜와 날씨가 열려요",
    legend: [
      { tone: "dry" as const, label: "맑음" },
      { tone: "mid" as const, label: "보통" },
      { tone: "wet" as const, label: "비 잦음" },
    ],
    lineHigh: "낮 최고",
    lineLow: "밤 최저",
    holidayLegend: "내 나라 공휴일",
    decade: "10년 평균",
    chartNote: "비 오는 날 = 하루 1mm 이상 온 날 · NASA POWER 2016–2025 10년 평균",
    chartAria: (label: string) => `52주 차트 · ${label} 선택됨`,
    chartHint: "좌우 화살표로 주간을 옮길 수 있어요",
    readout: (w: number, dates: string, rain: string, hi: number, lo: number) =>
      `${w}주차 · ${dates} · ${rain} · 낮 ${hi}° / 밤 ${lo}°`,
    banner: (cur: string, n: number, dir: string, better: string, rain: string) =>
      `${cur} 대신 ${n}주 ${dir}인 ${better}(${rain})로 일정을 조정하면 비 맞을 확률이 크게 줄어요.`,
    bannerBefore: "앞",
    bannerAfter: "뒤",
    bannerCta: (better: string) => `${better}로 이동`,
    monthsTitle: "월별 기후 요약",
    monthsSub: "12개월을 같은 52주 값으로 평균했어요",
    conclusionTag: "3초 결론",
    panelTag: "선택한 주간",
    rainFreq: "강수 빈도",
    tempRange: "낮 / 밤",
    comfort: "여행 쾌적도",
    avgMm: (mm: number) => `주간 평균 ${mm}mm`,
    scoreOf: (n: number) => `${n}점`,
    scoreMax: " / 100점",
    chilly: "쌀쌀·추움",
    warmer: (origin: string, d: number) => `${origin}보다 ${d}° 따뜻해요`,
    colder: (origin: string, d: number) => `${origin}보다 ${d}° 추워요`,
    similar: (origin: string) => `${withJosa(origin, "과", "와")} 비슷해요`,
    outfit: "옷차림",
    pack: "준비물",
    panelNote: "10년 평균값이에요 · 비 오는 날은 하루 1mm 이상 온 날",
    shareTitle: "이 날짜 어때?",
    shareSub: "눌러서 복사하면 일행에게 그대로 보낼 수 있어요",
    shareAction: "공유하기",
    copyAction: "문구 복사",
    copied: "문구를 복사했어요",
    failed: "복사하지 못했어요. 주소창의 주소를 직접 복사해 주세요.",
    openWeek: "이 주간 자세히",
  },
  en: {
    compare: "+ Compare Cities",
    compareAria: "Compare with another city",
    compareCta: "Compare weather with another city →",
    compareChip: (name: string) => `vs ${name}`,
    timingTitle: "When should you go?",
    timingSub: "The clearest stretch, the quiet one, and the one to skip",
    cardSunny: "Clearest weeks",
    cardQuiet: "Clear & quiet",
    cardWet: "Wet weeks",
    cardSunnyAria: (span: string, rain: string) => `Clearest weeks ${span} · ${rain}`,
    cardQuietAria: (span: string) => `Clear and quiet ${span}`,
    cardWetAria: (span: string) => `Wettest weeks ${span}`,
    chartTitle: "52 weeks of the year, week by week",
    chartSub: "Tap a week to see its dates and weather",
    legend: [
      { tone: "dry" as const, label: "Dry" },
      { tone: "mid" as const, label: "Mixed" },
      { tone: "wet" as const, label: "Rainy" },
    ],
    lineHigh: "Day high",
    lineLow: "Night low",
    holidayLegend: "Your holidays",
    decade: "10-yr average",
    chartNote: "Rainy day = 1 mm or more · NASA POWER 2016–2025, 10-year weekly normals",
    chartAria: (label: string) => `52-week chart · ${label} selected`,
    chartHint: "Use the arrow keys to move a week",
    readout: (w: number, dates: string, rain: string, hi: number, lo: number) =>
      `Week ${w} · ${dates} · ${rain} · High ${hi}° / Low ${lo}°`,
    banner: (cur: string, n: number, dir: string, better: string, rain: string) =>
      `Shifting ${n} week${n === 1 ? "" : "s"} ${dir} from ${cur} to ${better} (${rain}) significantly lowers your chance of rain.`,
    bannerBefore: "earlier",
    bannerAfter: "later",
    bannerCta: (better: string) => `View ${better}`,
    monthsTitle: "Month by month",
    monthsSub: "Each month is the average of the same 52 weekly cells",
    conclusionTag: "The short answer",
    panelTag: "Selected week",
    rainFreq: "Rain frequency",
    tempRange: "High / Low",
    comfort: "Trip comfort",
    avgMm: (mm: number) => `${mm} mm a week`,
    scoreOf: (n: number) => `${n}`,
    scoreMax: " / 100",
    chilly: "Chilly",
    warmer: (origin: string, d: number) => `${d}° warmer than ${origin}`,
    colder: (origin: string, d: number) => `${d}° cooler than ${origin}`,
    similar: (origin: string) => `About the same as ${origin}`,
    outfit: "What to wear",
    pack: "Pack",
    panelNote: "10-year weekly normals · a rainy day has 1 mm or more",
    shareTitle: "How about these dates?",
    shareSub: "One tap copies a line you can send to whoever you travel with",
    shareAction: "Share",
    copyAction: "Copy text",
    copied: "Copied to the clipboard",
    failed: "Couldn't copy — copy the address bar instead.",
    openWeek: "This week in detail",
  },
} as const;

export function cityCopy(lang: Lang) {
  return COPY[lang];
}

export type CityTexts = ReturnType<typeof cityCopy>;
