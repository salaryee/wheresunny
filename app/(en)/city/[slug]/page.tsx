import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CityClient } from "@/components/CityClient";
import { CITIES, getCity } from "@/lib/data";
import { currentWeek, weekLabel, weekYear } from "@/lib/format";

export function generateStaticParams() {
  return CITIES.map((c) => ({ slug: c.slug }));
}

export function generateMetadata({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { w?: string };
}): Metadata {
  const city = getCity(params.slug);
  if (!city) return { title: "Destination not found" };
  const w = Math.min(52, Math.max(1, Number(searchParams.w) || currentWeek()));
  const year = weekYear(w);
  const k = city.weeks[w - 1];
  const label = weekLabel(w, "en", year);
  const title = `${city.en} in ${label} — ${k.rain.toFixed(1)} rainy days`;
  const description = `${city.en} (${city.countryEn}) week ${w}: ${k.rain.toFixed(
    1
  )} rainy days of 7, ${Math.round(k.tmax)}° / ${Math.round(k.tmin)}°C, Clear Score ${k.score}. 52 weeks of NASA weekly normals.`;
  return {
    title,
    description,
    alternates: {
      canonical: `/city/${city.slug}`,
      languages: { en: `/city/${city.slug}`, ko: `/ko/city/${city.slug}` },
    },
    openGraph: {
      title,
      description,
      url: `/city/${city.slug}?w=${w}`,
      images: [{ url: `/api/og?city=${city.slug}&w=w${w}&lang=en`, width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function Page({ params, searchParams }: { params: { slug: string }; searchParams: { w?: string } }) {
  const city = getCity(params.slug);
  if (!city) notFound();
  const w = Math.min(52, Math.max(1, Number(searchParams.w) || currentWeek()));
  return <CityClient city={city} lang="en" initialWeek={w} currentWeek={currentWeek()} />;
}
