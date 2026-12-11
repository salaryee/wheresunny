import type { Metadata } from "next";
import { HomeClient } from "@/components/HomeClient";
import { getCity, CITY_COUNT } from "@/lib/data";
import { cityIndex, homeBoard } from "@/lib/home-data";
import { resolveOriginSlug } from "@/lib/origin";

export const metadata: Metadata = {
  title: "가장 맑은 여행 주간 찾기",
  description:
    `다음 달에 많이 가는 여행지의 성수기와 비 오는 날, ${CITY_COUNT}개 여행지의 가장 맑은 2주. 월 평균이 아니라 WMO 평년값과 NASA 10년 주간 데이터로 한눈에 봅니다.`,
  alternates: { canonical: "/ko", languages: { en: "/", ko: "/ko" } },
  openGraph: {
    type: "website",
    siteName: "WhereSunny",
    title: "WhereSunny — 가장 맑은 여행 주간 찾기",
    description:
      `다음 달 인기 여행지 날씨와 ${CITY_COUNT}개 여행지의 가장 맑은 2주를 한눈에.`,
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
      `다음 달 인기 여행지 날씨와 ${CITY_COUNT}개 여행지의 가장 맑은 2주를 한눈에.`,
    images: ["/api/og?lang=ko"],
  },
};

export default function Page({ searchParams }: { searchParams: { from?: string } }) {
  const from = resolveOriginSlug(searchParams.from, "ko", (slug) => Boolean(getCity(slug)));
  const home = homeBoard("ko");

  return (
    <HomeClient
      lang="ko"
      month={home.month}
      cityIndex={cityIndex()}
      board={home.board}
      outlooks={home.outlooks}
      initialFrom={from}
      hasFrom={Boolean(searchParams.from)}
    />
  );
}
