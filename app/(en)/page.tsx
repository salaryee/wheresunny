import type { Metadata } from "next";
import { HomeClient } from "@/components/HomeClient";
import { getCity } from "@/lib/data";
import { cityIndex, homeBoard } from "@/lib/home-data";
import { resolveOriginSlug } from "@/lib/origin";

export const metadata: Metadata = {
  title: "WhereSunny — find your clearest week to travel",
  description:
    "Next month's weather for the places people actually go, plus the clearest 2 weeks of the year for 250 destinations. Weekly NASA data, not monthly averages.",
  alternates: { canonical: "/", languages: { en: "/", ko: "/ko" } },
  openGraph: {
    type: "website",
    siteName: "WhereSunny",
    title: "WhereSunny — find your clearest week to travel",
    description:
      "Weekly weather for 250 destinations. Pick the week the rain stops, before peak season.",
    url: "/",
    images: [
      {
        url: "/api/og?lang=en",
        width: 1200,
        height: 630,
        alt: "WhereSunny — find your clearest week to travel",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "WhereSunny — find your clearest week to travel",
    description:
      "Weekly weather for 250 destinations. Pick the week the rain stops, before peak season.",
    images: ["/api/og?lang=en"],
  },
};

export default function Page({ searchParams }: { searchParams: { from?: string } }) {
  const from = resolveOriginSlug(searchParams.from, "en", (slug) => Boolean(getCity(slug)));
  const home = homeBoard("en", from);

  return (
    <>
      <HomeClient
        lang="en"
        month={home.month}
        cityIndex={cityIndex()}
        board={home.board}
        initialTab={home.initialTab}
        outlooks={home.outlooks}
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
            description:
              "Weekly weather for 250 destinations — next month's outlook and each city's clearest 2 weeks of the year.",
          }),
        }}
      />
    </>
  );
}
