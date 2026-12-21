import type { City, Lang } from "./types";
import { cityDeep } from "./phase2";
import { monthIndex } from "./format";
import { gradeOf } from "./comfort";
import { dryWindowRain, rainShort } from "./rain";
import { timingOf } from "./timing";
import { runLabel } from "./timing-words";
import { wetWindowLabel, withJosa } from "./v3";

/**
 * The one crawlable block at the bottom of a city page: twelve one-line months and
 * three questions, collapsed by default.
 *
 * The 52-week screen is the product and stays the first thing on the page; this is
 * text for the reader who typed "오사카 우기" into a search box, and the same strings
 * feed the FAQPage JSON-LD in `app/**\/city/[slug]/page.tsx`, so what Google reads is
 * exactly what a person can open and read. Nothing here is new data: the months are
 * averages of the same weekly cells, the driest answer is `timingOf(city).dry` — the
 * same run the city page prints under its name — and the wet answer the same
 * wet-window label the grid uses.
 */

export type MonthLine = {
  m: number; // 1-12
  tone: "ideal" | "clear" | "mixed" | "wet";
  emoji: string;
  label: string; // 대체로 맑음 · Mostly clear
  rain: number; // rainy days a week, one decimal
  rainText: string; // 하루 정도 · ~1 day
  tmax: number;
  tmin: number;
};

function monthName(m: number, lang: Lang): string {
  return lang === "ko" ? `${m}월` : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1];
}

/** twelve months, each as the average of the weeks that start inside it */
export function monthLines(city: City, lang: Lang): MonthLine[] {
  const rows: { m: number; rain: number; mm: number; tmax: number; tmin: number; n: number }[] = Array.from(
    { length: 12 },
    (_, i) => ({ m: i + 1, rain: 0, mm: 0, tmax: 0, tmin: 0, n: 0 })
  );
  for (const k of city.weeks) {
    const m = monthIndex(k.w, 2027);
    const row = rows[m];
    row.rain += k.rain;
    row.mm += k.mm;
    row.tmax += k.tmax;
    row.tmin += k.tmin;
    row.n += 1;
  }
  return rows.map((r) => {
    const rain = r.n ? r.rain / r.n : 0;
    const mm = r.n ? r.mm / r.n : 0;
    const tmax = r.n ? r.tmax / r.n : 0;
    const tmin = r.n ? r.tmin / r.n : 0;
    const band = gradeOf(rain, mm, tmax);
    return {
      m: r.m,
      tone: band.tone,
      emoji: band.emoji,
      label: lang === "ko" ? band.ko : band.en,
      rain: Math.round(rain * 10) / 10,
      rainText: rainShort(rain, lang),
      tmax: Math.round(tmax),
      tmin: Math.round(tmin),
    };
  });
}

/** "1월 · 대체로 맑음 · 주당 비 하루 정도 · 6°/-3°" — one line a crawler can read */
export function monthLineText(row: MonthLine, lang: Lang): string {
  const temp = lang === "ko" ? `${row.tmax}°/${row.tmin}°` : `${row.tmax}°/${row.tmin}°`;
  return lang === "ko"
    ? `${monthName(row.m, lang)} · ${row.emoji} ${row.label} · 주당 비 ${row.rainText} · ${temp}`
    : `${monthName(row.m, lang)} · ${row.emoji} ${row.label} · ${row.rainText} rain a week · ${temp}`;
}

export type Faq = { q: string; a: string };

export function cityFaq(city: City, lang: Lang): Faq[] {
  const dry = timingOf(city).dry;
  const weeks = dry.len;
  const span = runLabel(dry.a, dry.b, lang);
  const dryGrade = gradeOf(dry.rain, dry.mm, dry.hi);
  const wet = wetWindowLabel(city, lang);
  const name = lang === "ko" ? city.ko : city.en;

  if (lang === "ko") {
    return [
      {
        q: `${name}에서 비가 가장 적은 주간은 언제인가요?`,
        a: `비가 가장 적은 ${weeks}주는 ${span}. 이 기간 ${dryWindowRain(dry.rain, "ko")}, 낮 최고 ${Math.round(
          dry.hi
        )}° · 밤 최저 ${Math.round(dry.lo)}°C로 ${dryGrade.emoji} ${dryGrade.ko} 등급입니다.`,
      },
      {
        q: `${name} 여행에서 피해야 할 우기는 언제인가요?`,
        a: wet
          ? `비가 가장 많은 때는 ${withJosa(wet, "이에요", "예요")}. 이 시기는 일정을 옮기거나 실내 일정을 섞는 편이 좋아요. 52주 표에서 붉은 칸은 내 나라 공휴일이 낀 주간이에요.`
          : `1년 내내 비가 고르게 와요. 어느 때든 우산을 챙기고, 52주 표에서 상대적으로 맑은 주간을 골라 보세요.`,
      },
      {
        q: `이 페이지의 날씨는 무엇을 기준으로 하나요?`,
        a: `비 오는 날과 강수량은 WMO 1991–2020 기후평년값(각국 기상청 제출, NOAA NCEI 배포)이고, 주별 흐름·기온·습도는 NASA POWER 2016–2025년 10년 일자료의 주간 평균이에요. 월 평균이 아니라 1월 1일부터 7일 단위 52주로 계산합니다.`,
      },
    ];
  }
  return [
    {
      q: `When is the driest week to visit ${name}?`,
      a: `The driest ${weeks} weeks are ${span}: ${dryWindowRain(dry.rain, "en")}, daytime highs of ${Math.round(
        dry.hi
      )}°C and nights of ${Math.round(dry.lo)}°C — ${dryGrade.en}.`,
    },
    {
      q: `When is the rainy season in ${name}?`,
      a: wet
        ? `The wettest stretch is ${wet}. Expect rain most days then; shift the dates or mix in indoor plans. In the 52-week grid, a red cell marks a week that overlaps your own country's public holidays.`
        : `Rain is spread evenly through the year, so pack a rain layer whenever you go and pick the clearer weeks on the 52-week grid.`,
    },
    {
      q: `What weather data is this page built on?`,
      a: `Rainy days and rainfall come from the WMO 1991–2020 climate normals (submitted by national weather services, distributed by NOAA NCEI); the week-to-week shape, temperatures and humidity are 10-year weekly averages from NASA POWER (2016–2025). The year is cut into 52 weeks from 1 January, not monthly averages.`,
    },
  ];
}

/** the JSON-LD Google reads — same questions and answers the page shows when opened */
export function faqJsonLd(city: City, lang: Lang) {
  // Tier 1 cities carry their own deep FAQ (data/phase2-cities.json) — JSON-LD must
  // match the questions a reader can open on the page, so the deep set wins.
  const deep = cityDeep(city.slug, lang);
  const faqs = deep ? deep.faq.faq : cityFaq(city, lang);
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}
