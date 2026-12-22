import type { Metadata } from "next";
import { HomeClient } from "@/components/HomeClient";
import { GuidesStrip } from "@/components/GuidesStrip";
import { cityIndex, homeData } from "@/lib/home-data";
import { holidaySeed } from "@/lib/holiday-seed";
import { vacationTable } from "@/lib/vacation-table";
import { trendingCities } from "@/lib/trending";
import { defaultOrigin } from "@/lib/origin";
import { DESC_KO, VALUE_KO, ogImage } from "@/lib/metadata";
import { siteSchema } from "@/lib/site-schema";

/**
 * 검색 인덱스·타이밍 카드·월별 역탐색은 모두 빌드 시점에 한 번 계산되고, 순위 티커만
 * 5분마다 새로 읽어요. 그 사이엔 CDN이 그대로 서빙합니다.
 */
export const revalidate = 300;

export const metadata: Metadata = {
  // absolute: the layout template would otherwise append "· WhereSunny" twice
  title: { absolute: VALUE_KO },
  description: DESC_KO,
  alternates: { canonical: "/ko", languages: { en: "/", ko: "/ko", "x-default": "/" } },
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
  const home = homeData("ko");
  const trending = await trendingCities();
  const holiday = holidaySeed("ko");

  return (
    <>
      <HomeClient
        lang="ko"
        month={home.month}
        tabs={home.tabs}
        vacationTable={vacationTable("ko")}
        cityIndex={cityIndex()}
        trending={trending}
        initialFrom={from}
        guidesStrip={<GuidesStrip lang="ko" />}
        holiday={holiday}
      />
      {/* 영문 홈과 같은 Organization + WebSite @graph를 /ko에도 낸다 — 한국어 페이지가
          검색 결과에서 브랜드 이름으로 묶이는 근거가 여기에 있다. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(siteSchema("ko")) }}
      />
    </>
  );
}
