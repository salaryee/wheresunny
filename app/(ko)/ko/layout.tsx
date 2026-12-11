import "../../globals.css";
import type { Metadata } from "next";
import { CITY_COUNT } from "@/lib/data";
import { Analytics } from "@vercel/analytics/next";
import { UnitProvider } from "@/components/UnitProvider";
import { baseMetadata } from "@/lib/metadata";

export const metadata: Metadata = {
  ...baseMetadata,
  title: {
    default: "WhereSunny — 가장 맑은 여행 주간을 찾아보세요",
    template: "%s · WhereSunny",
  },
  description:
    `월 평균이 아니라 주 단위 날씨. ${CITY_COUNT}개 여행지 · 52주 · WMO 평년값과 NASA 10년 데이터로, 비가 그치고 성수기 인파가 오기 전 딱 그 주간을 찾아드립니다.`,
  openGraph: {
    ...baseMetadata.openGraph,
    title: "WhereSunny — 가장 맑은 여행 주간 찾기",
    description:
      `월 평균이 아니라 주 단위 날씨. ${CITY_COUNT}개 여행지에서 비가 가장 적은 주간을 찾아보세요.`,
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
    ...baseMetadata.twitter,
    title: "WhereSunny — 가장 맑은 여행 주간 찾기",
    description:
      `월 평균이 아니라 주 단위 날씨. ${CITY_COUNT}개 여행지에서 비가 가장 적은 주간을 찾아보세요.`,
    images: ["/api/og?lang=ko"],
  },
};

export default function KoLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        {/* AdSense site ownership: plain async script in the initial HTML head so the
            verification crawler reads it without running JS. */}
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1943227176261432"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        <UnitProvider>{children}</UnitProvider>
        <Analytics />
      </body>
    </html>
  );
}
