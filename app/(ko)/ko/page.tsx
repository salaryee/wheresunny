import type { Metadata } from "next";
import { HomeClient } from "@/components/HomeClient";
import { CITIES, weekRows } from "@/lib/data";
import { currentWeek, weekLabel, weekYear } from "@/lib/format";

export const metadata: Metadata = {
  title: "가장 맑은 여행 주간 찾기",
  description:
    "1년 52주 중에서 비가 가장 적은 여행지를 찾아보세요. 250개 여행지 · NASA 10년 주간 평균 날씨.",
  alternates: { canonical: "/ko", languages: { en: "/", ko: "/ko" } },
  openGraph: {
    type: "website",
    siteName: "WhereSunny",
    title: "WhereSunny — 가장 맑은 여행 주간 찾기",
    description:
      "월 평균이 아니라 주 단위 날씨. 250개 여행지에서 비가 가장 적은 주간을 찾아보세요.",
    url: "/ko",
    locale: "ko_KR",
    images: [
      {
        url: "/api/og?lang=ko",
        width: 1200,
        height: 630,
        alt: "WhereSunny — 가장 맑은 여행 주간 찾기",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "WhereSunny — 가장 맑은 여행 주간 찾기",
    description:
      "월 평균이 아니라 주 단위 날씨. 250개 여행지에서 비가 가장 적은 주간을 찾아보세요.",
    images: ["/api/og?lang=ko"],
  },
};

export default function Page({ searchParams }: { searchParams: { w?: string } }) {
  const now = new Date();
  const cw = currentWeek(now);
  const w = Math.min(52, Math.max(1, Number(searchParams.w) || cw));
  const year = weekYear(w, now);
  const rows = weekRows(CITIES, w);
  const cityIndex = CITIES.map((c) => ({
    slug: c.slug,
    en: c.en,
    ko: c.ko,
    cEn: c.countryEn,
    cKo: c.countryKo,
    lat: c.lat,
  }));

  return (
    <HomeClient
      lang="ko"
      year={year}
      currentWeek={cw}
      initialWeek={w}
      cityIndex={cityIndex}
      initialRows={rows}
    />
  );
}
