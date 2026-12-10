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
  if (!pair) return { title: "Comparison not found" };
  const [a, b] = pair;
  const w = resolveWeek(params.week);
  const year = weekYear(w);
  const ka = a.weeks[w - 1];
  const kb = b.weeks[w - 1];
  const label = weekLabel(w, "en", year);
  const title = `${a.en} vs ${b.en} — ${label} weather`;
  const description = `Same week, two cities: ${a.en} — ${rainShort(ka.rain, "en")} of rain (weather fit ${
    ka.score
  }/100) vs ${b.en} — ${rainShort(kb.rain, "en")} (${kb.score}/100).`;
  return {
    title,
    description,
    alternates: {
      canonical: `/compare/${params.pair}/w${w}`,
      languages: { en: `/compare/${params.pair}/w${w}`, ko: `/ko/compare/${params.pair}/w${w}` },
    },
    openGraph: {
      title,
      description,
      url: `/compare/${params.pair}/w${w}`,
      images: [{ url: `/api/og?pair=${params.pair}&w=w${w}&lang=en`, width: 1200, height: 630 }],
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
