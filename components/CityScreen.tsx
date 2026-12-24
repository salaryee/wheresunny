import { CityClient } from "./CityClient";
import { CityDeep } from "./CityDeep";
import { hasCityDeep } from "@/lib/phase2";
import { getCity } from "@/lib/data";
import { monthIndex } from "@/lib/format";
import { cityIndex } from "@/lib/home-data";
import { monthRanking } from "@/lib/month-rank";
import { defaultOrigin, seriesOf } from "@/lib/origin";
import { TIMING_YEAR } from "@/lib/timing-words";
import { weekAltTable } from "@/lib/week-alts-server";
import type { City, Lang } from "@/lib/types";

/**
 * The city screen's shell, shared by the routes that show it:
 *
 *   /city/bangkok        — mode B (v10.1): the one-line verdict, the 12-month ranking,
 *                          that month's week ranking and the selected week — in that order
 *   /city/bangkok?m=2    — mode A (v10.1, rewritten to `/city/bangkok/m/2` by middleware):
 *                          the chosen month's verdict, its week ranking, the selected week
 *                          and the 12-month ranking below
 *   /city/bangkok/w/20   — the same screen with week 20 already selected and its month
 *                          (the week's start month) in the guide
 *                          (`?w=20` is rewritten to it in middleware)
 *
 * Neither page reads a search parameter: the screen is the same for every reader, so the
 * CDN can keep it. The departure city comes from the language default here and is
 * corrected in the browser — the city in `?from=` first, then Vercel's IP city.
 */
export function CityScreen({
  city,
  lang,
  week,
  month,
}: {
  city: City;
  lang: Lang;
  week?: number;
  /** 1–12 — mode A (destination + month) */
  month?: number;
}) {
  const origin = getCity(defaultOrigin(lang))!;
  const ranking = monthRanking(city);
  const best = ranking[0];

  let initialMonth: number;
  let initialWeek: number;
  let initialMode: "month" | "year";
  if (month && month >= 1 && month <= 12) {
    initialMonth = month - 1;
    initialWeek = ranking.find((r) => r.m === initialMonth)?.week ?? best.week;
    initialMode = "month";
  } else if (week && week >= 1 && week <= 52) {
    initialMonth = monthIndex(week, TIMING_YEAR);
    initialWeek = week;
    initialMode = "month";
  } else {
    // mode B: destination only — the #1 month and its clearest week
    initialMonth = best.m;
    initialWeek = best.week;
    initialMode = "year";
  }

  return (
    <CityClient
      city={city}
      lang={lang}
      initialWeek={initialWeek}
      initialMonth={initialMonth}
      initialMode={initialMode}
      origin={{
        slug: origin.slug,
        en: origin.en,
        ko: origin.ko,
        cEn: origin.countryEn,
        cKo: origin.countryKo,
        cc: origin.cc,
      }}
      originSeries={seriesOf(origin)}
      weekAlts={weekAltTable(city, lang)}
      deep={hasCityDeep(city.slug) ? <CityDeep slug={city.slug} lang={lang} /> : undefined}
      cityIndex={cityIndex()}
    />
  );
}
