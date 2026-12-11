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
  if (!city) return { title: "여행지를 찾을 수 없어요" };

  // 주가 없는 URL은 "언제 가면 좋을까" 화면이에요
  if (!Number(searchParams.w)) {
    const plan = bestPlan(city);
    const year = weekYear(plan.peak.a);
    const days = fortnights(plan.peak.a, year);
    const range = dayRangeText(days.start, days.end, "ko");
    const title = `${city.ko} 언제 가면 좋을까 — 가장 맑은 2주 (${range})`;
    const description = `${city.ko}(${city.countryKo}) 여행 최적기: ${range}, ${rainSentence2w(
      plan.peak.rain,
      "ko"
    )}, ${Math.round(plan.peak.tmax)}° / ${Math.round(plan.peak.tmin)}°C, 쾌적도 ${plan.peak.score}점 (${
      gradeOf(plan.peak.rain, plan.peak.mm, plan.peak.tmax).ko
    }). 가장 맑은 때, 덜 붐비는 때, 피해야 할 우기를 52주 색깔 표로 한눈에.`;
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
        url: `/ko/city/${city.slug}`,
        images: [{ url: `/api/og?city=${city.slug}&w=w${plan.peak.a}&lang=ko`, width: 1200, height: 630 }],
      },
      twitter: { card: "summary_large_image" },
    };
  }

  const w = Math.min(52, Math.max(1, Number(searchParams.w)));
  const year = weekYear(w);
  const k = city.weeks[w - 1];
  const label = weekLabel(w, "ko", year);
  const title = `${city.ko} ${label} 날씨 — ${rainShort(k.rain, "ko")} 비`;
  const description = `${city.ko}(${city.countryKo}) ${label}: ${rainSentence(
    k.rain,
    "ko"
  )}, ${Math.round(k.tmax)}° / ${Math.round(k.tmin)}°C, 쾌적도 ${k.score}점 (${gradeOf(k.rain, k.mm, k.tmax).ko}). WMO 평년값·NASA 10년 주간 평균.`;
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
  const view = Number(searchParams.w) ? "week" : "overview";
  const w = Math.min(52, Math.max(1, Number(searchParams.w) || 1));
  const originSlug = resolveOriginSlug(searchParams.from, "ko", (slug) => Boolean(getCity(slug)));
  const originCity = getCity(originSlug)!;

  return (
    <CityClient
      city={city}
      lang="ko"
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
