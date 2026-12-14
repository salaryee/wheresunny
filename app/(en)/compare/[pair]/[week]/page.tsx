import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CompareClient } from "@/components/CompareClient";
import { resolvePair, resolveWeek } from "@/lib/data";
import { compareSeo } from "@/lib/seo";
import { ogImage } from "@/lib/metadata";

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
  if (!pair) return { title: "Comparison not found" };
  const [a, b] = pair;
  const w = resolveWeek(params.week);
  const { title, description } = compareSeo(a, b, w, "en");
  return {
    title,
    description,
    alternates: {
      canonical: `/compare/${params.pair}/w${w}`,
      languages: { en: `/compare/${params.pair}/w${w}`, ko: `/ko/compare/${params.pair}/w${w}`, "x-default": `/compare/${params.pair}/w${w}` },
    },
    openGraph: {
      title,
      description,
      url: `/compare/${params.pair}/w${w}`,
      images: [{ url: ogImage(`pair=${params.pair}&w=w${w}&lang=en`), width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function Page({ params }: { params: { pair: string; week: string } }) {
  const pair = resolvePair(params.pair);
  if (!pair) notFound();
  const w = resolveWeek(params.week);
  return <CompareClient a={pair[0]} b={pair[1]} week={w} lang="en" />;
}
