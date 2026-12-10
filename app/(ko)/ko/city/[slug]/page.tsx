import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CityClient } from "@/components/CityClient";
import { CITIES, getCity } from "@/lib/data";
import { currentWeek, dayRangeText, fortnights, weekLabel, weekYear } from "@/lib/format";
import { bestPlan } from "@/lib/best";
import { comfortBand } from "@/lib/comfort";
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
  searchParams: { w?: string; mode?: string };
}): Metadata {
  const city = getCity(params.slug);
  if (!city) return { title: "여행지를 찾을 수 없습니다" };

  if (searchParams.mode === "best") {
    const plan = bestPlan(city);
    const year = weekYear(plan.peak.a);
    const days = fortnights(plan.peak.a, year);
    const range = dayRangeText(days.start, days.end, "ko");
    const title = `${city.ko} 언제 가면 좋을까 — ${range} 가장 맑은 2주`;
    const description = `${city.ko}(${city.countryKo}) 최적 시기: ${range}, ${rainSentence2w(
      plan.peak.rain,
      "ko"
    )}, ${Math.round(plan.peak.tmax)}°/${Math.round(plan.peak.tmin)}°C, 여행 쾌적도 ${
      plan.peak.score
    }점(100점 만점). 피크·비수기·우기 3가지 주간과 52주 히트맵.`;
    return {
      title,
      description,
      alternates: {
        canonical: `/ko/city/${city.slug}`,
        languages: { en: `/city/${city.slug}`, ko: `/ko/city/${city.slug}` },
      },
      openGraph: {
        title,
        description,
        url: `/ko/city/${city.slug}?mode=best`,
        images: [{ url: `/api/og?city=${city.slug}&w=w${plan.peak.a}&lang=ko`, width: 1200, height: 630 }],
      },
      twitter: { card: "summary_large_image" },
    };
  }

  const w = Math.min(52, Math.max(1, Number(searchParams.w) || currentWeek()));
  const year = weekYear(w);
  const k = city.weeks[w - 1];
  const label = weekLabel(w, "ko", year);
  const title = `${city.ko} ${label} 날씨 — 비는 ${rainShort(k.rain, "ko")}`;
  const description = `${city.ko}(${city.countryKo}) ${label}: ${rainSentence(k.rain, "ko")}, ${Math.round(
    k.tmax
  )}°/${Math.round(k.tmin)}°C, 여행 쾌적도 ${k.score}점(100점 만점) · ${comfortBand(k.score).ko}. 52주 NASA 주간 평균.`;
  return {
    title,
    description,
    alternates: {
      canonical: `/ko/city/${city.slug}`,
      languages: { en: `/city/${city.slug}`, ko: `/ko/city/${city.slug}` },
    },
    openGraph: {
      title,
      description,
      url: `/ko/city/${city.slug}?w=${w}`,
      images: [{ url: `/api/og?city=${city.slug}&w=w${w}&lang=ko`, width: 1200, height: 630 }],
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
  const mode = searchParams.mode === "best" ? "best" : "week";
  const w = Math.min(52, Math.max(1, Number(searchParams.w) || currentWeek()));
  const originSlug = resolveOriginSlug(searchParams.from, "ko", (slug) => Boolean(getCity(slug)));
  const originCity = getCity(originSlug)!;

  return (
    <CityClient
      city={city}
      lang="ko"
      mode={mode}
      initialWeek={w}
      currentWeek={currentWeek()}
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
