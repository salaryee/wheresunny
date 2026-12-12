import type { Metadata } from "next";
import { HomeClient } from "@/components/HomeClient";
import { cityIndex, homeBoard } from "@/lib/home-data";
import { trendingCities } from "@/lib/trending";
import { defaultOrigin } from "@/lib/origin";
import { DESC_KO, VALUE_KO, ogImage } from "@/lib/metadata";

/** 이번 달 보드 + 5분짜리 티커 — 5분마다 다시 만들고 그 사이엔 CDN이 서빙해요 */
export const revalidate = 300;

export const metadata: Metadata = {
  // absolute: the layout template would otherwise append "· WhereSunny" twice
  title: { absolute: VALUE_KO },
  description: DESC_KO,
  alternates: { canonical: "/ko", languages: { en: "/", ko: "/ko" } },
  openGraph: {
    type: "website",
    siteName: "WhereSunny",
    title: VALUE_KO,
    description: DESC_KO,
    url: "/ko",
    locale: "ko_KR",
    images: [
      {
        url: ogImage("lang=ko"),
        width: 1200,
        height: 630,
        alt: VALUE_KO,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: VALUE_KO,
    description: DESC_KO,
    images: [ogImage("lang=ko")],
  },
};

export default async function Page() {
  const from = defaultOrigin("ko");
  const home = homeBoard("ko");
  const trending = await trendingCities();

  return (
    <HomeClient
      lang="ko"
      month={home.month}
      cityIndex={cityIndex()}
      board={home.board}
      outlooks={home.outlooks}
      trending={trending}
      initialFrom={from}
    />
  );
}
