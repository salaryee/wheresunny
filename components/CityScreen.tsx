import { CityClient } from "./CityClient";
import { CityDeep } from "./CityDeep";
import { hasCityDeep } from "@/lib/phase2";
import { getCity } from "@/lib/data";
import { cityIndex } from "@/lib/home-data";
import { cityCrossLinks } from "@/lib/cross-links";
import { defaultOrigin, seriesOf } from "@/lib/origin";
import { timingOf } from "@/lib/timing";
import { weekAltTable } from "@/lib/week-alts-server";
import type { City, Lang } from "@/lib/types";

/**
 * The city screen's shell, shared by the two routes that show it:
 *
 *   /city/bangkok        — the year overview (prerendered, one page per city)
 *   /city/bangkok/w/20   — the same screen with week 20 already selected
 *                          (`?w=20` is rewritten to it in middleware)
 *
 * Both pages hand over the same things, and neither reads a search parameter: the
 * screen is the same for every reader, so the CDN can keep it. The departure city
 * comes from the language default here and is corrected in the browser — the city
 * in `?from=` first, then Vercel's IP city.
 *
 * With no week in the URL the screen opens the week the home card recommends: the
 * first week of the driest run `lib/timing` found, so the card and the page it opens
 * cannot name two different weeks.
 */
export function CityScreen({ city, lang, week }: { city: City; lang: Lang; week?: number }) {
  const origin = getCity(defaultOrigin(lang))!;
  return (
    <CityClient
      city={city}
      lang={lang}
      initialWeek={week && week >= 1 && week <= 52 ? week : timingOf(city).dry.a}
      origin={{
        slug: origin.slug,
        en: origin.en,
        ko: origin.ko,
        cEn: origin.countryEn,
        cKo: origin.countryKo,
        cc: origin.cc,
      }}
      originSeries={seriesOf(origin)}
      crossLinks={cityCrossLinks(city)}
      weekAlts={weekAltTable(city, lang)}
      deep={hasCityDeep(city.slug) ? <CityDeep slug={city.slug} lang={lang} /> : undefined}
      cityIndex={cityIndex()}
    />
  );
}
