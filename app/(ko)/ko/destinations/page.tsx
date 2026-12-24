import type { Metadata } from "next";
import { DestinationList } from "@/components/DestinationList";
import { exploreItems } from "@/lib/explore";
import { CITY_COUNT } from "@/lib/data";
import { defaultOrigin } from "@/lib/origin";
import { kstMonth } from "@/lib/format";

/** 달을 고르면 순서가 바뀌는 화면 — 페이지 자체는 모두에게 같아요 */
export const revalidate = 3600;

export const metadata: Metadata = {
  title: "어디든 비 안 오는 주간부터 찾아보세요",
  description:
    `여행할 달을 고르면 ${CITY_COUNT}개 도시를 그 달 날씨가 좋은 순서로 보여드려요. 도시·국가 검색과 권역 필터, 가장 맑은 주간으로 바로 가는 링크까지.`,
  alternates: { canonical: "/ko/destinations", languages: { en: "/destinations", ko: "/ko/destinations", "x-default": "/destinations" } },
};

export default function Page() {
  return <DestinationList lang="ko" initialFrom={defaultOrigin("ko")} items={exploreItems("ko")} month={kstMonth()} />;
}
