import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CompareClient } from "@/components/CompareClient";
import { resolvePair, resolveWeek } from "@/lib/data";
import { compareSeo } from "@/lib/seo";
import { ogImage } from "@/lib/metadata";

/**
 * A week of two cities never changes, so the answer is built the first time anyone
 * asks for it and kept: `generateStaticParams` is empty on purpose (that is what puts
 * the route in on-demand ISR mode rather than per-request rendering).
 */
export const revalidate = 604800;

export function generateStaticParams() {
  return [] as { pair: string; week: string }[];
}

export function generateMetadata({
  params,
}: {
  params: { pair: string; week: string };
}): Metadata {
  const pair = resolvePair(params.pair);
  if (!pair) return { title: "비교 페이지를 찾을 수 없습니다" };
  const [a, b] = pair;
  const w = resolveWeek(params.week);
  const { title, description } = compareSeo(a, b, w, "ko");
  return {
    title,
    description,
    alternates: {
      canonical: `/ko/compare/${params.pair}/w${w}`,
      languages: { en: `/compare/${params.pair}/w${w}`, ko: `/ko/compare/${params.pair}/w${w}`, "x-default": `/compare/${params.pair}/w${w}` },
    },
    openGraph: {
      title,
      description,
      url: `/ko/compare/${params.pair}/w${w}`,
      images: [{ url: ogImage(`pair=${params.pair}&w=w${w}&lang=ko`), width: 1200, height: 630 }],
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
