import type { Metadata } from "next";
import { DestinationList } from "@/components/DestinationList";
import { getCity } from "@/lib/data";
import { resolveOriginSlug } from "@/lib/origin";

export const metadata: Metadata = {
  title: "여행지 246곳",
  description:
    "WhereSunny가 다루는 246개 여행지를 지역별로 모았어요. 도시마다 1년 중 가장 맑은 2주가 함께 보입니다.",
  alternates: { canonical: "/ko/destinations", languages: { en: "/destinations", ko: "/ko/destinations" } },
};

export default function Page({ searchParams }: { searchParams: { from?: string } }) {
  const from = resolveOriginSlug(searchParams.from, "ko", (slug) => Boolean(getCity(slug)));
  return <DestinationList lang="ko" from={from} />;
}
