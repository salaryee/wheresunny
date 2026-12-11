import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CityClient } from "@/components/CityClient";
import { CITIES, getCity } from "@/lib/data";
import { dayRangeText, fortnights, weekLabel, weekYear } from "@/lib/format";
import { bestPlan } from "@/lib/best";
import { gradeOf } from "@/lib/comfort";
import { resolveOriginSlug, seriesOf } from "@/lib/origin";
import { rainSentence, rainSentence2w, rainShort } from "@/lib/rain";

export function generateStaticParams() {
  return CITIES.map((c) => ({ slug: c.slug }));
}

export function generateMetadata({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { w?: string };
}): Metadata {
  const city = getCity(params.slug);
  if (!city) return { title: "Destination not found" };

  // no week in the URL: this is the "when to go" screen
  if (!Number(searchParams.w)) {
    const plan = bestPlan(city);
    const year = weekYear(plan.peak.a);
    const days = fortnights(plan.peak.a, year);
    const range = dayRangeText(days.start, days.end, "en");
    const title = `When to go to ${city.en} — clearest 2 weeks (${range})`;
    const description = `${city.en} (${city.countryEn}) best time to go: ${range}, ${rainSentence2w(
      plan.peak.rain,
      "en"
    )}, ${Math.round(plan.peak.tmax)}° / ${Math.round(plan.peak.tmin)}°C, weather fit ${
      plan.peak.score
    }/100 (${gradeOf(plan.peak.rain, plan.peak.mm, plan.peak.tmax).en}). The peak, shoulder and wet weeks on one 52-week map.`;
    return {
      title,
      description,
      alternates: {
        canonical: `/city/${city.slug}`,
        languages: { en: `/city/${city.slug}`, ko: `/ko/city/${city.slug}` },
      },
      openGraph: {
        title,
        description,
        url: `/city/${city.slug}`,
        images: [{ url: `/api/og?city=${city.slug}&w=w${plan.peak.a}&lang=en`, width: 1200, height: 630 }],
      },
      twitter: { card: "summary_large_image" },
    };
  }

  const w = Math.min(52, Math.max(1, Number(searchParams.w)));
  const year = weekYear(w);
  const k = city.weeks[w - 1];
  const label = weekLabel(w, "en", year);
  const title = `${city.en} in ${label} — ${rainShort(k.rain, "en")} rain`;
  const description = `${city.en} (${city.countryEn}) ${label}: ${rainSentence(
    k.rain,
    "en"
  )}, ${Math.round(k.tmax)}° / ${Math.round(k.tmin)}°C, weather fit ${k.score}/100 (${gradeOf(k.rain, k.mm, k.tmax).en}). 52 weeks: WMO climate normals with NASA weekly shape.`;
  return {
    title,
    description,
    alternates: {
      canonical: `/city/${city.slug}`,
      languages: { en: `/city/${city.slug}`, ko: `/ko/city/${city.slug}` },
    },
    openGraph: {
      title,
      description,
      url: `/city/${city.slug}?w=${w}`,
      images: [{ url: `/api/og?city=${city.slug}&w=w${w}&lang=en`, width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function Page({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { w?: string; from?: string; mode?: string };
}) {
  const city = getCity(params.slug);
  if (!city) notFound();
  const view = Number(searchParams.w) ? "week" : "overview";
  const w = Math.min(52, Math.max(1, Number(searchParams.w) || 1));
  const originSlug = resolveOriginSlug(searchParams.from, "en", (slug) => Boolean(getCity(slug)));
  const originCity = getCity(originSlug)!;

  return (
    <CityClient
      city={city}
      lang="en"
      view={view}
      initialWeek={w}
      origin={{
        slug: originCity.slug,
        en: originCity.en,
        ko: originCity.ko,
        cEn: originCity.countryEn,
        cKo: originCity.countryKo,
      }}
      originSeries={seriesOf(originCity)}
    />
  );
}
