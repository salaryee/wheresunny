import type { Metadata } from "next";
import { HomeClient } from "@/components/HomeClient";
import { cityIndex, homeBoard } from "@/lib/home-data";
import { trendingCities } from "@/lib/trending";
import { defaultOrigin } from "@/lib/origin";
import { DESC_EN, VALUE_EN, ogImage } from "@/lib/metadata";

/**
 * The board is this month's and the ticker is five minutes old at most, so the page
 * is rebuilt every five minutes and served from the edge in between. Nothing here
 * reads a search parameter: `?from=` is applied in the browser (components/visit.ts).
 */
export const revalidate = 300;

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
        url: ogImage("lang=en"),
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
    images: [ogImage("lang=en")],
  },
};

export default async function Page() {
  const from = defaultOrigin("en");
  const home = homeBoard("en");
  const trending = await trendingCities();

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
