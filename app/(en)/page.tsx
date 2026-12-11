import type { Metadata } from "next";
import { HomeClient } from "@/components/HomeClient";
import { CITIES, getCity, weekRows } from "@/lib/data";
import { currentWeek, weekLabel, weekYear } from "@/lib/format";
import { POPULAR, resolveOriginSlug, seriesOf } from "@/lib/origin";

export const metadata: Metadata = {
  title: "WhereSunny — find your clearest week to travel",
  description:
    "Pick a place and we'll find its clearest 2 weeks. Weekly weather for 250 destinations, the temperature jump from your departure city, and what to pack. 10 years of NASA data — not monthly averages.",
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

export default function Page({ searchParams }: { searchParams: { w?: string; from?: string } }) {
  const now = new Date();
  const cw = currentWeek(now);
  const w = Math.min(52, Math.max(1, Number(searchParams.w) || cw));
  const year = weekYear(w, now);
  const rows = weekRows(CITIES, w);
  const from = resolveOriginSlug(searchParams.from, "en", (slug) => Boolean(getCity(slug)));
  const cityIndex = CITIES.map((c) => ({
    slug: c.slug,
    en: c.en,
    ko: c.ko,
    cEn: c.countryEn,
    cKo: c.countryKo,
    lat: c.lat,
    best: c.best[0][2],
  }));

  return (
    <>
      <HomeClient
        lang="en"
        year={year}
        currentWeek={cw}
        initialWeek={w}
        cityIndex={cityIndex}
        initialRows={rows}
        initialFrom={from}
        hasFrom={Boolean(searchParams.from)}
        initialScores={seriesOf(getCity(POPULAR["en"][0])!).score}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "WhereSunny",
            url: "https://wheresunny.app",
            description: `Weekly weather for 250 destinations. ${weekLabel(w, "en", year)}: the clearest places to travel this week.`,
          }),
        }}
      />
    </>
  );
}
