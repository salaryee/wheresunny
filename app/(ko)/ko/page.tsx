import type { Metadata } from "next";
import { HomeClient } from "@/components/HomeClient";
import { getCity } from "@/lib/data";
import { cityIndex, homeBoard, popularSlugs } from "@/lib/home-data";
import { trendingCities } from "@/lib/trending";
import { resolveOriginSlug } from "@/lib/origin";
import { DESC_KO, VALUE_KO } from "@/lib/metadata";

export const metadata: Metadata = {
  // absolute: the layout template would otherwise append "· WhereSunny" twice
  title: { absolute: VALUE_KO },
  description: DESC_KO,
  alternates: { canonical: "/ko", languages: { en: "/", ko: "/ko" } },
  openGraph: {
    type: "website",
    siteName: "WhereSunny",
    title: VALUE_KO,
    description: DESC_KO,
    url: "/ko",
    locale: "ko_KR",
    images: [
      {
        url: "/api/og?lang=ko",
        width: 1200,
        height: 630,
        alt: VALUE_KO,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: VALUE_KO,
    description: DESC_KO,
    images: ["/api/og?lang=ko"],
  },
};

export default async function Page({ searchParams }: { searchParams: { from?: string } }) {
  const from = resolveOriginSlug(searchParams.from, "ko", (slug) => Boolean(getCity(slug)));
  const home = homeBoard("ko");
  const trending = await trendingCities(popularSlugs(home.board));

  return (
    <HomeClient
      lang="ko"
      month={home.month}
      cityIndex={cityIndex()}
      board={home.board}
      outlooks={home.outlooks}
      trending={trending}
      initialFrom={from}
      hasFrom={Boolean(searchParams.from)}
    />
  );
}
