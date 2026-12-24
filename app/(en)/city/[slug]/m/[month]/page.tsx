import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CityScreen } from "@/components/CityScreen";
import { getCity } from "@/lib/data";
import { cityWeekSeo } from "@/lib/seo";
import { ogImage } from "@/lib/metadata";
import { MONTHS_EN_LONG } from "@/lib/format";
import { monthRanking } from "@/lib/month-rank";

/**
 * v10 mode A — destination + month: `/city/tokyo/m/2`.
 * `?m=2` on `/city/tokyo` is rewritten here by middleware (same as `?w=`).
 */
export const revalidate = 604800;

export function generateStaticParams() {
  return [] as { slug: string; month: string }[];
}

function monthParam(raw: string): number {
  return /^([1-9]|1[0-2])$/.test(raw) ? Number(raw) : 0;
}

export function generateMetadata({ params }: { params: { slug: string; month: string } }): Metadata {
  const city = getCity(params.slug);
  const m = monthParam(params.month);
  if (!city || !m) return { title: "Destination not found" };
  const row = monthRanking(city).find((r) => r.m === m - 1);
  const week = row?.week ?? 1;
  const { description } = cityWeekSeo(city, week, "en");
  const title = `${city.en} in ${MONTHS_EN_LONG[m - 1]} · Weather and best week`;
  return {
    title,
    description,
    robots: { index: false, follow: true },
    alternates: {
      canonical: `/city/${city.slug}`,
      languages: { en: `/city/${city.slug}`, ko: `/ko/city/${city.slug}`, "x-default": `/city/${city.slug}` },
    },
    openGraph: {
      title,
      description,
      url: `/city/${city.slug}/m/${m}`,
      images: [{ url: ogImage(`city=${city.slug}&w=w${week}&lang=en`), width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function Page({ params }: { params: { slug: string; month: string } }) {
  const city = getCity(params.slug);
  if (!city) notFound();
  const m = monthParam(params.month);
  if (!m) notFound();
  return <CityScreen city={city} lang="en" month={m} />;
}
