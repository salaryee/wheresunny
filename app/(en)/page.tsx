import type { Metadata } from "next";
import { HomeClient } from "@/components/HomeClient";
import { GuidesStrip } from "@/components/GuidesStrip";
import { cityIndex, homeData } from "@/lib/home-data";
import { holidaySeed } from "@/lib/holiday-seed";
import { vacationTable } from "@/lib/vacation-table";
import { trendingCities } from "@/lib/trending";
import { defaultOrigin } from "@/lib/origin";
import { DESC_EN, VALUE_EN, ogImage } from "@/lib/metadata";
import { siteSchema } from "@/lib/site-schema";

/**
 * The index, the timing cards and the reverse board are all built once per
 * revalidation; only the views ticker is re-read. Nothing here reads a search
 * parameter: `?from=` is applied in the browser (components/visit.ts).
 */
export const revalidate = 300;

export const metadata: Metadata = {
  // absolute: the layout template would otherwise append "· WhereSunny" twice
  title: { absolute: VALUE_EN },
  description: DESC_EN,
  alternates: { canonical: "/", languages: { en: "/", ko: "/ko", "x-default": "/" } },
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
  const home = homeData("en");
  const trending = await trendingCities();
  const holiday = holidaySeed("en");

  return (
    <>
      <HomeClient
        lang="en"
        month={home.month}
        tabs={home.tabs}
        vacationTable={vacationTable("en")}
        cityIndex={cityIndex()}
        trending={trending}
        initialFrom={from}
        guidesStrip={<GuidesStrip lang="en" />}
        holiday={holiday}
      />
      {/* Organization + WebSite in one @graph: the brand name, the mark and the
          three accounts that answer at their own URL (lib/site-schema.ts). */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(siteSchema("en")) }}
      />
    </>
  );
}
