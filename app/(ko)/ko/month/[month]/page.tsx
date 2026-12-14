import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MonthLanding } from "@/components/MonthLanding";
import { ogImage } from "@/lib/metadata";
import { monthFromNumber, monthPath } from "@/lib/month-links";
import { monthSeo } from "@/lib/month-landing";

/**
 * `/ko/month/2` — 한국어 월별 랜딩. 달마다 한 장씩 빌드 시점에 만들고, 그 달의 주간
 * 평균은 다른 화면과 같은 데이터에서 나오므로 배포 사이에 바뀌지 않아요.
 * 영문 짝은 `/best-time/february`이고, 두 주소가 서로를 hreflang으로 가리켜요.
 */
export const revalidate = 86400;
export const dynamicParams = false;

export function generateStaticParams() {
  return Array.from({ length: 12 }, (_, i) => ({ month: String(i + 1) }));
}

export function generateMetadata({ params }: { params: { month: string } }): Metadata {
  const month = monthFromNumber(params.month);
  if (month === null) return { title: "페이지를 찾을 수 없어요" };

  const { title, description } = monthSeo(month - 1, "ko");
  return {
    title,
    description,
    alternates: {
      canonical: monthPath("ko", month - 1),
      languages: {
        en: monthPath("en", month - 1),
        ko: monthPath("ko", month - 1),
        "x-default": monthPath("en", month - 1),
      },
    },
    openGraph: {
      title,
      description,
      url: monthPath("ko", month - 1),
      locale: "ko_KR",
      images: [{ url: ogImage("lang=ko"), width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function Page({ params }: { params: { month: string } }) {
  const month = monthFromNumber(params.month);
  if (month === null) notFound();
  return <MonthLanding lang="ko" month={month - 1} />;
}
