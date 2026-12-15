import type { City, Lang } from "./types";
import { monthIndex, weekLabel, weekYear } from "./format";
import { gradeOf } from "./comfort";
import { dryWindowRain, rainDaysPerWeek, rainMmShort, rainSentence } from "./rain";
import { timingOf } from "./timing";
import { monthName, monthSpan, runLabel, weekName, TIMING_YEAR } from "./timing-words";

/**
 * The strings Google shows, built in one place so they can be tested in one place.
 *
 * A title now opens with the words a traveller types — "{도시} 날씨", "건기 우기",
 * "여행 최적기", "best time to visit {city}", "dry season", "which is drier" — because
 * the old evening line ("비 때문에 여행 망치기 싫다면") read well on the page and told a
 * search engine nothing. The city title carries the month the page itself calls the
 * driest (`timingOf(city).dry`), so the promise in the title and the run printed in
 * the body are the same stretch of the year.
 *
 * `scripts/verify_josa.mjs` renders every one of these for every city and week, so a
 * particle in a title is checked like a particle on the page.
 */

export function cityOverviewSeo(city: City, lang: Lang): { title: string; description: string } {
  const dry = timingOf(city).dry;
  const weeks = dry.len;
  const span = runLabel(dry.a, dry.b, lang);
  const hi = Math.round(dry.hi);
  const lo = Math.round(dry.lo);
  if (lang === "ko") {
    // the month the driest run starts in — "12월 여행 최적기"
    const best = monthName(monthIndex(dry.a, TIMING_YEAR), "ko");
    return {
      title: `${city.ko} 날씨 · 건기 우기 및 ${best} 여행 최적기`,
      description: `${city.ko}(${city.countryKo})의 주간 강수일수와 낮·밤 평균 기온(°C). NASA 10년 관측과 WMO 30년 평년값으로 보면 비가 가장 적은 ${weeks}주는 ${span}이고, 이 기간 ${dryWindowRain(
        dry.rain,
        "ko"
      )} 낮 최고 ${hi}°C, 밤 최저 ${lo}°C예요. 우기와 건기를 52주 표에서 한눈에 비교하세요.`,
    };
  }
  // ---- English -------------------------------------------------------------
  // The line a traveller reads in a search result answers the two things they type:
  // *when* (the dry run named by month) and *will it rain* (the odds of the weeks in
  // it). ` · WhereSunny` is appended by the layout's title template, so it is not part
  // of the 65-character budget — only what this function returns is.
  const bestMonths = monthSpan(dry.a, dry.b, "en");
  const titleWithMonths = `Best Time to Visit ${city.en} (${bestMonths}): Driest Weeks & Rain Odds`;
  // Past 65 characters a result is truncated, so the parenthetical month goes first:
  // the city and the promise are what the line cannot lose. The body still names the
  // dry run in its first screen, and the description below keeps the exact weeks.
  const title =
    titleWithMonths.length > 65
      ? `Best Time to Visit ${city.en}: Driest Weeks & Rain Odds`
      : titleWithMonths;

  // 155 characters is where a description is cut mid-sentence, so a city whose name
  // and window overflow it spends the cut on the closing call instead (the page's own
  // promise, repeated), never on the wet-season question the reader came with: the
  // weeks and the temperatures stay whole.
  const head = `${city.en}'s driest travel window is ${span} (${rainDaysPerWeek(
    dry.rain,
    "en"
  )}, ${lo === hi ? `${hi}` : `${lo}–${hi}`}°C).`;
  const tails = [
    "Compare all 52 weeks of rain & sunshine odds before you book.",
    "Compare all 52 weeks of rain & sunshine before you book.",
    "See all 52 weeks of rain & sunshine before you book.",
    "See all 52 weeks of rain & sunshine.",
  ];
  const tail = tails.find((t) => head.length + 1 + t.length <= 155) ?? tails[tails.length - 1];
  return { title, description: `${head} ${tail}` };
}

export function cityWeekSeo(city: City, week: number, lang: Lang): { title: string; description: string } {
  const year = weekYear(week);
  const label = weekLabel(week, lang, year);
  const k = city.weeks[week - 1];
  const hi = Math.round(k.tmax);
  const lo = Math.round(k.tmin);
  const band = gradeOf(k.rain, k.mm, k.tmax);
  const n = Math.round(k.rain);
  // a rainy week still has to answer the reader who wants to move the trip: name the
  // city's own driest run (`timingOf(city).dry`), the same one the page prints
  const dry = timingOf(city).dry;
  const drySpan = runLabel(dry.a, dry.b, lang);
  if (lang === "ko") {
    return {
      title: `${city.ko} ${weekName(week, lang)} 날씨 — ${rainDaysPerWeek(k.rain, "ko")}`,
      description: `${city.ko}(${city.countryKo}) ${label} 날씨: ${rainSentence(
        k.rain,
        "ko"
      )}, ${hi}° / ${lo}°C, ${band.ko}. 건기·우기와 비 오는 날·기온을 WMO 평년값과 NASA 10년 주간 평균으로 정리했어요.${
        band.tone === "wet" ? ` 비를 피하려면 가장 맑은 ${dry.len}주(${drySpan})로 날짜를 옮겨 보세요.` : ""
      }`,
    };
  }
  const rainyTitle = k.rain < 0.5 ? "<1 Rainy Day/Wk" : `${n} Rainy ${n === 1 ? "Day" : "Days"}/Wk`;
  return {
    title: `${city.en} ${weekName(week, "en")} Weather — ${rainyTitle}`,
    description: `${city.en} (${city.countryEn}) in ${label}: ${rainSentence(
      k.rain,
      "en"
    )}, highs ${hi}°C and lows ${lo}°C — ${band.en}. Rainy season, dry season and the week-by-week outlook from WMO normals and 10 years of NASA data.${
      band.tone === "wet" ? ` To dodge the rain, the driest ${dry.len} weeks are ${drySpan}.` : ""
    }`,
  };
}

export function compareSeo(a: City, b: City, week: number, lang: Lang): { title: string; description: string } {
  const year = weekYear(week);
  const label = weekLabel(week, lang, year);
  const ka = a.weeks[week - 1];
  const kb = b.weeks[week - 1];
  const ga = gradeOf(ka.rain, ka.mm, ka.tmax);
  const gb = gradeOf(kb.rain, kb.mm, kb.tmax);
  if (lang === "ko") {
    return {
      title: `${a.ko} vs ${b.ko} 날씨 비교 · 언제가 더 맑을까?`,
      description: `같은 주간 두 도시의 비 비교: ${a.ko} 주당 비 ${rainMmShort(ka.rain, ka.mm, "ko")} · ${ga.ko} vs ${b.ko} 주당 비 ${rainMmShort(
        kb.rain,
        kb.mm,
        "ko"
      )} · ${gb.ko} (${label}). 건기·우기 차이와 도시별 여행 최적기까지 한 화면에서 비교하세요.`,
    };
  }
  return {
    title: `${a.en} vs ${b.en} Weather: Which Is Drier by Week?`,
    description: `Same week, two cities on rain: ${a.en} — ${rainMmShort(ka.rain, ka.mm, "en")} a week, ${ga.en} vs ${b.en} — ${rainMmShort(
      kb.rain,
      kb.mm,
      "en"
    )} a week, ${gb.en} (${label}). Rainy days, rainfall and daytime highs side by side, plus the driest weeks of each city.`,
  };
}
