import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CityScreen } from "@/components/CityScreen";
import { getCity } from "@/lib/data";
import { cityWeekSeo } from "@/lib/seo";
import { ogImage } from "@/lib/metadata";
import { MONTHS_KO } from "@/lib/format";
import { monthRanking } from "@/lib/month-rank";

/**
 * v10 모드 A — 목적지 + 월: `/ko/city/tokyo/m/2`.
 *
 * `/ko/city/tokyo?m=2` 링크는 미들웨어가 이 경로로 rewrite하므로 주소창은 그대로
 * `?m=2`이고, 페이지 자체는 주간 페이지(`/w/[week]`)처럼 온디맨드 ISR로 캐시된다.
 * 주간 페이지와 같은 noindex·follow(개요 페이지의 얇은 중복이라 색인하지 않음).
 */
export const revalidate = 604800;

export function generateStaticParams() {
  return [] as { slug: string; month: string }[];
}

function monthParam(raw: string): number {
  const n = /^([1-9]|1[0-2])$/.test(raw) ? Number(raw) : 0;
  return n;
}

export function generateMetadata({ params }: { params: { slug: string; month: string } }): Metadata {
  const city = getCity(params.slug);
  const m = monthParam(params.month);
  if (!city || !m) return { title: "여행지를 찾을 수 없어요" };
  const row = monthRanking(city).find((r) => r.m === m - 1);
  const week = row?.week ?? 1;
  const { title, description } = cityWeekSeo(city, week, "ko");
  const monthTitle = `${city.ko} ${MONTHS_KO[m - 1]} 날씨 · 여행하기 좋은 주`;
  return {
    title: monthTitle,
    description,
    robots: { index: false, follow: true },
    alternates: {
      canonical: `/ko/city/${city.slug}`,
      languages: { en: `/city/${city.slug}`, ko: `/ko/city/${city.slug}`, "x-default": `/city/${city.slug}` },
    },
    openGraph: {
      title,
      description,
      url: `/ko/city/${city.slug}/m/${m}`,
      images: [{ url: ogImage(`city=${city.slug}&w=w${week}&lang=ko`), width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function Page({ params }: { params: { slug: string; month: string } }) {
  const city = getCity(params.slug);
  if (!city) notFound();
  const m = monthParam(params.month);
  if (!m) notFound();
  return <CityScreen city={city} lang="ko" month={m} />;
}
