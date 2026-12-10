import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CompareClient } from "@/components/CompareClient";
import { resolvePair, resolveWeek } from "@/lib/data";
import { weekLabel, weekYear } from "@/lib/format";
import { rainShort } from "@/lib/rain";

export function generateMetadata({
  params,
}: {
  params: { pair: string; week: string };
}): Metadata {
  const pair = resolvePair(params.pair);
  if (!pair) return { title: "비교 페이지를 찾을 수 없습니다" };
  const [a, b] = pair;
  const w = resolveWeek(params.week);
  const year = weekYear(w);
  const ka = a.weeks[w - 1];
  const kb = b.weeks[w - 1];
  const label = weekLabel(w, "ko", year);
  const title = `${a.ko} vs ${b.ko} — ${label} 날씨 비교`;
  const description = `같은 주간, 두 도시: ${a.ko} 비는 ${rainShort(ka.rain, "ko")}(쾌적 ${ka.score}점) vs ${
    b.ko
  } 비는 ${rainShort(kb.rain, "ko")}(${kb.score}점). 100점 만점 여행 쾌적도.`;
  return {
    title,
    description,
    alternates: {
      canonical: `/ko/compare/${params.pair}/w${w}`,
      languages: { en: `/compare/${params.pair}/w${w}`, ko: `/ko/compare/${params.pair}/w${w}` },
    },
    openGraph: {
      title,
      description,
      url: `/ko/compare/${params.pair}/w${w}`,
      images: [{ url: `/api/og?pair=${params.pair}&w=w${w}&lang=ko`, width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function Page({ params }: { params: { pair: string; week: string } }) {
  const pair = resolvePair(params.pair);
  if (!pair) notFound();
  const w = resolveWeek(params.week);
  return <CompareClient a={pair[0]} b={pair[1]} week={w} lang="ko" />;
}
