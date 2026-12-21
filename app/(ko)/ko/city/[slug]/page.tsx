import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CityScreen } from "@/components/CityScreen";
import { CITIES, getCity } from "@/lib/data";
import { faqJsonLd } from "@/lib/city-faq";
import { timingOf } from "@/lib/timing";
import { cityOverviewSeo } from "@/lib/seo";
import { ogImage } from "@/lib/metadata";
import { isTier1City } from "@/lib/seo-allowlist";

/**
 * 52주 한눈에 보기 — 도시를 공유하고 검색에 노출하는 URL이에요. 검색 파라미터를
 * 읽지 않으므로 도시마다 한 번 prerender되고 CDN이 그대로 서빙합니다. 주간은
 * `/ko/city/bangkok/w/20` 경로로 열리고(`?w=20` 링크는 미들웨어가 그리로 rewrite),
 * 그 페이지는 온디맨드 ISR이에요.
 */
export const revalidate = 86400;

export function generateStaticParams() {
  return CITIES.map((c) => ({ slug: c.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const city = getCity(params.slug);
  if (!city) return { title: "여행지를 찾을 수 없어요" };

  const { title, description } = cityOverviewSeo(city, "ko");
  // the week the page itself calls the driest (`timingOf(city).dry`), so the card
  // and the body name the same stretch of the year
  const dryWeek = timingOf(city).dry.a;
  return {
    title,
    description,
    // Tier 1 cities (lib/seo-allowlist.ts) stay indexable; every other overview is
    // `noindex, follow` until the page is deepened in Phase 2 — its self-canonical
    // stays as it is so a reader's link and a future re-open point at one URL
    robots: { index: isTier1City(city.slug), follow: true },
    alternates: {
      canonical: `/ko/city/${city.slug}`,
      languages: { en: `/city/${city.slug}`, ko: `/ko/city/${city.slug}`, "x-default": `/city/${city.slug}` },
    },
    openGraph: {
      title,
      description,
      url: `/ko/city/${city.slug}`,
      images: [{ url: ogImage(`city=${city.slug}&w=w${dryWeek}&lang=ko`), width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function Page({ params }: { params: { slug: string } }) {
  const city = getCity(params.slug);
  if (!city) notFound();

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(city, "ko")) }} />
      <CityScreen city={city} lang="ko" />
    </>
  );
}
