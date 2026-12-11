import type { Metadata } from "next";
import { HomeClient } from "@/components/HomeClient";
import { CITIES, getCity, weekRows } from "@/lib/data";
import { currentWeek, weekYear } from "@/lib/format";
import { POPULAR, resolveOriginSlug, seriesOf } from "@/lib/origin";

export const metadata: Metadata = {
  title: "가장 맑은 여행 주간 찾기",
  description:
    "어디로 떠날지만 고르세요. 250개 여행지의 가장 맑은 2주와 주간 날씨, 출발지 대비 기온 차와 옷차림까지 한 번에. NASA 10년 주간 평균.",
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

export default function Page({ searchParams }: { searchParams: { w?: string; from?: string } }) {
  const now = new Date();
  const cw = currentWeek(now);
  const w = Math.min(52, Math.max(1, Number(searchParams.w) || cw));
  const year = weekYear(w, now);
  const rows = weekRows(CITIES, w);
  const from = resolveOriginSlug(searchParams.from, "ko", (slug) => Boolean(getCity(slug)));
  const cityIndex = CITIES.map((c) => ({
    slug: c.slug,
    en: c.en,
    ko: c.ko,
    cEn: c.countryEn,
    cKo: c.countryKo,
    lat: c.lat,
    best: c.best[0][2],
  }));

  return (
    <HomeClient
      lang="ko"
      year={year}
      currentWeek={cw}
      initialWeek={w}
      cityIndex={cityIndex}
      initialRows={rows}
      initialFrom={from}
      hasFrom={Boolean(searchParams.from)}
      initialScores={seriesOf(getCity(POPULAR["ko"][0])!).score}
    />
  );
}
