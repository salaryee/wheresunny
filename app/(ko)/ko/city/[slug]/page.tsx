import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CityClient } from "@/components/CityClient";
import { CITIES, getCity } from "@/lib/data";
import { currentWeek, weekLabel, weekYear } from "@/lib/format";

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
  if (!city) return { title: "여행지를 찾을 수 없습니다" };
  const w = Math.min(52, Math.max(1, Number(searchParams.w) || currentWeek()));
  const year = weekYear(w);
  const k = city.weeks[w - 1];
  const label = weekLabel(w, "ko", year);
  const title = `${city.ko} ${label} 날씨 — 비 오는 날 ${k.rain.toFixed(1)}일`;
  const description = `${city.ko}(${city.countryKo}) ${label}: 7일 중 비 오는 날 ${k.rain.toFixed(1)}일, ${Math.round(
    k.tmax
  )}°/${Math.round(k.tmin)}°C, Clear Score ${k.score}. 52주 NASA 주간 평균.`;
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

export default function Page({ params, searchParams }: { params: { slug: string }; searchParams: { w?: string } }) {
  const city = getCity(params.slug);
  if (!city) notFound();
  const w = Math.min(52, Math.max(1, Number(searchParams.w) || currentWeek()));
  return <CityClient city={city} lang="ko" initialWeek={w} currentWeek={currentWeek()} />;
}
