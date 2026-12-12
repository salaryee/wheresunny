import { CityClient } from "./CityClient";
import { getCity } from "@/lib/data";
import { defaultOrigin, seriesOf } from "@/lib/origin";
import type { City, Lang } from "@/lib/types";

/**
 * The city screen's shell, shared by the two routes that show it:
 *
 *   /city/bangkok        — the 52-week overview (prerendered, one page per city)
 *   /city/bangkok/w/20   — one week (on-demand ISR; `?w=20` is rewritten to it)
 *
 * Both pages hand over the same things, and neither reads a search parameter: the
 * screen is the same for every reader, so the CDN can keep it. The departure city
 * comes from the language default here and is corrected in the browser — the city
 * in `?from=` first, then Vercel's IP city.
 */
export function CityScreen({
  city,
  lang,
  view,
  week,
}: {
  city: City;
  lang: Lang;
  view: "overview" | "week";
  week: number;
}) {
  const origin = getCity(defaultOrigin(lang))!;
  return (
    <CityClient
      city={city}
      lang={lang}
      view={view}
      initialWeek={week}
      origin={{
        slug: origin.slug,
        en: origin.en,
        ko: origin.ko,
        cEn: origin.countryEn,
        cKo: origin.countryKo,
      }}
      originSeries={seriesOf(origin)}
    />
  );
}
