import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CityClient } from "@/components/CityClient";
import { CITIES, getCity } from "@/lib/data";
import { resolveOriginSlug, seriesOf } from "@/lib/origin";
import { faqJsonLd } from "@/lib/city-faq";
import { cityOverviewSeo, cityWeekSeo } from "@/lib/seo";
import { ogImage } from "@/lib/metadata";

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
  if (!city) return { title: "여행지를 찾을 수 없어요" };

  // 주가 없는 URL은 "언제 가면 좋을까" 화면이에요
  if (!Number(searchParams.w)) {
    const { title, description } = cityOverviewSeo(city, "ko");
    const peakWeek = city.best[0][0];
    return {
      title,
      description,
      alternates: {
        canonical: `/ko/city/${city.slug}`,
        languages: { en: `/city/${city.slug}`, ko: `/ko/city/${city.slug}` },
      },
      openGraph: {
        title,
        description,
        url: `/ko/city/${city.slug}`,
        images: [{ url: ogImage(`city=${city.slug}&w=w${peakWeek}&lang=ko`), width: 1200, height: 630 }],
      },
      twitter: { card: "summary_large_image" },
    };
  }

  const w = Math.min(52, Math.max(1, Number(searchParams.w)));
  const { title, description } = cityWeekSeo(city, w, "ko");
  return {
    title,
    description,
    alternates: {
      canonical: `/ko/city/${city.slug}`,
      languages: { en: `/city/${city.slug}`, ko: `/ko/city/${city.slug}` },
    },
    openGraph: {
      title,
      description,
      url: `/ko/city/${city.slug}?w=${w}`,
      images: [{ url: ogImage(`city=${city.slug}&w=w${w}&lang=ko`), width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function Page({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { w?: string; from?: string; mode?: string };
}) {
  const city = getCity(params.slug);
  if (!city) notFound();
  const view = Number(searchParams.w) ? "week" : "overview";
  const w = Math.min(52, Math.max(1, Number(searchParams.w) || 1));
  const originSlug = resolveOriginSlug(searchParams.from, "ko", (slug) => Boolean(getCity(slug)));
  const originCity = getCity(originSlug)!;

  return (
    <>
      {view === "overview" ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(city, "ko")) }}
        />
      ) : null}
      <CityClient
        city={city}
        lang="ko"
        view={view}
        initialWeek={w}
        origin={{
          slug: originCity.slug,
          en: originCity.en,
          ko: originCity.ko,
          cEn: originCity.countryEn,
          cKo: originCity.countryKo,
        }}
        originSeries={seriesOf(originCity)}
        hasFrom={Boolean(searchParams.from)}
      />
    </>
  );
}
