import type { Metadata } from "next";
import { HomeClient } from "@/components/HomeClient";
import { getCity } from "@/lib/data";
import { cityIndex, homeBoard, popularSlugs } from "@/lib/home-data";
import { trendingCities } from "@/lib/trending";
import { resolveOriginSlug } from "@/lib/origin";
import { DESC_EN, VALUE_EN } from "@/lib/metadata";

export const metadata: Metadata = {
  // absolute: the layout template would otherwise append "· WhereSunny" twice
  title: { absolute: VALUE_EN },
  description: DESC_EN,
  alternates: { canonical: "/", languages: { en: "/", ko: "/ko" } },
  openGraph: {
    type: "website",
    siteName: "WhereSunny",
    title: VALUE_EN,
    description: DESC_EN,
    url: "/",
    images: [
      {
        url: "/api/og?lang=en",
        width: 1200,
        height: 630,
        alt: VALUE_EN,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: VALUE_EN,
    description: DESC_EN,
    images: ["/api/og?lang=en"],
  },
};

export default async function Page({ searchParams }: { searchParams: { from?: string } }) {
  const from = resolveOriginSlug(searchParams.from, "en", (slug) => Boolean(getCity(slug)));
  const home = homeBoard("en");
  const trending = await trendingCities(popularSlugs(home.board));

  return (
    <>
      <HomeClient
        lang="en"
        month={home.month}
        cityIndex={cityIndex()}
        board={home.board}
        outlooks={home.outlooks}
        trending={trending}
        initialFrom={from}
        hasFrom={Boolean(searchParams.from)}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "WhereSunny",
            url: "https://wheresunny.app",
            description: DESC_EN,
          }),
        }}
      />
    </>
  );
}
