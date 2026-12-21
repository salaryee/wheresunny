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
 * The 52-week overview — the URL a city is shared and indexed by. It carries no
 * search parameters, so it is prerendered once per city and served from the edge.
 * A week is a path of its own: `/city/bangkok/w/20` (on-demand ISR), which is where
 * a `?w=20` link is rewritten to in middleware.
 */
export const revalidate = 86400;

export function generateStaticParams() {
  return CITIES.map((c) => ({ slug: c.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const city = getCity(params.slug);
  if (!city) return { title: "Destination not found" };

  const { title, description } = cityOverviewSeo(city, "en");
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
      canonical: `/city/${city.slug}`,
      languages: { en: `/city/${city.slug}`, ko: `/ko/city/${city.slug}`, "x-default": `/city/${city.slug}` },
    },
    openGraph: {
      title,
      description,
      url: `/city/${city.slug}`,
      images: [{ url: ogImage(`city=${city.slug}&w=w${dryWeek}&lang=en`), width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function Page({ params }: { params: { slug: string } }) {
  const city = getCity(params.slug);
  if (!city) notFound();

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(city, "en")) }} />
      <CityScreen city={city} lang="en" />
    </>
  );
}
