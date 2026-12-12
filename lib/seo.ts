import type { City, Lang } from "./types";
import { weekLabel, weekYear } from "./format";
import { gradeOf } from "./comfort";
import { dryWindowRain, rainMmShort, rainSentence, rainShort } from "./rain";
import { timingOf } from "./timing";
import { runLabel } from "./timing-words";

/**
 * The strings Google shows, built in one place so they can be tested in one place.
 *
 * The city page's title now leads with what people actually type — "오사카 우기",
 * "오사카 여행 최적기", "osaka rainy season", "best time to visit osaka" — and the
 * description replaced the old comfort score ("쾌적도 67점", "weather fit 67/100")
 * with the two things the page is about: rainy days and temperature. The score still
 * ranks weeks inside the app; it just is not the pitch any more.
 *
 * `scripts/verify_josa.mjs` renders every one of these for every city and week, so a
 * particle in a title is checked like a particle on the page.
 *
 * The overview's "driest weeks" are `timingOf(city).dry` — the run the city page
 * itself prints under the name. It used to be the precomputed two-week `city.best`,
 * which named a different stretch than the body for 105 of the 239 cities (Hong Kong
 * said November here and December–January on the page).
 */

export function cityOverviewSeo(city: City, lang: Lang): { title: string; description: string } {
  const dry = timingOf(city).dry;
  const weeks = dry.len;
  const span = runLabel(dry.a, dry.b, lang);
  const hi = Math.round(dry.hi);
  const lo = Math.round(dry.lo);
  if (lang === "ko") {
    return {
      title: `${city.ko} 건기·우기 및 여행 최적기 — 비 없는 주간 찾기`,
      description: `${city.ko}(${city.countryKo}) 건기·우기와 여행 최적기: 비가 가장 적은 ${weeks}주는 ${span}. 이 기간 ${dryWindowRain(
        dry.rain,
        "ko"
      )}, 낮 최고 ${hi}° · 밤 최저 ${lo}°C. 비 오는 날과 기온을 1월부터 52주로 나눈 표에서 한눈에 보고, 피해야 할 우기까지 확인하세요.`,
    };
  }
  return {
    title: `Best Time to Visit ${city.en} — Driest Weeks & Rainy Season`,
    description: `${city.en} (${city.countryEn}) dry season, rainy season and best time to go: the driest ${weeks} weeks are ${span}, ${dryWindowRain(
      dry.rain,
      "en"
    )}, daytime highs of ${hi}°C and nights of ${lo}°C. Week-by-week rainy days and temperatures from 1 January, not monthly averages.`,
  };
}

export function cityWeekSeo(city: City, week: number, lang: Lang): { title: string; description: string } {
  const year = weekYear(week);
  const label = weekLabel(week, lang, year);
  const k = city.weeks[week - 1];
  const hi = Math.round(k.tmax);
  const lo = Math.round(k.tmin);
  const band = gradeOf(k.rain, k.mm, k.tmax);
  if (lang === "ko") {
    return {
      title: `${city.ko} ${label} 날씨 — ${rainShort(k.rain, "ko")} 비`,
      description: `${city.ko}(${city.countryKo}) ${label} 날씨: ${rainSentence(
        k.rain,
        "ko"
      )}, ${hi}° / ${lo}°C, ${band.ko}. 건기·우기와 비 오는 날·기온을 WMO 평년값과 NASA 10년 주간 평균으로 정리했어요.`,
    };
  }
  return {
    title: `${city.en} in ${label} — ${rainShort(k.rain, "en")} rain`,
    description: `${city.en} (${city.countryEn}) in ${label}: ${rainSentence(
      k.rain,
      "en"
    )}, highs ${hi}°C and lows ${lo}°C — ${band.en}. Rainy season, dry season and the week-by-week outlook from WMO normals and 10 years of NASA data.`,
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
      title: `${a.ko} vs ${b.ko} — ${label} 비·강수량 비교`,
      description: `같은 주간, 두 도시의 비 비교: ${a.ko} 주당 비 ${rainMmShort(ka.rain, ka.mm, "ko")} · ${ga.ko} vs ${b.ko} 주당 비 ${rainMmShort(
        kb.rain,
        kb.mm,
        "ko"
      )} · ${gb.ko}. 비 오는 날과 강수량, 기온을 한 화면에서.`,
    };
  }
  return {
    title: `${a.en} vs ${b.en} — ${label} rain & weather`,
    description: `Same week, two cities on rain: ${a.en} — ${rainMmShort(ka.rain, ka.mm, "en")} a week, ${ga.en} vs ${b.en} — ${rainMmShort(
      kb.rain,
      kb.mm,
      "en"
    )} a week, ${gb.en}. Rainy days, rainfall and temperature side by side.`,
  };
}
