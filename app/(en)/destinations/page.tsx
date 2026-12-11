import type { Metadata } from "next";
import { DestinationList } from "@/components/DestinationList";
import { exploreItems } from "@/lib/explore";
import { getCity, CITY_COUNT } from "@/lib/data";
import { resolveOriginSlug } from "@/lib/origin";

export const metadata: Metadata = {
  title: `Find sunny weeks across ${CITY_COUNT} destinations`,
  description:
    `Pick a travel month and see the driest, clearest of ${CITY_COUNT} destinations first — search by city or country, filter by region, and open each city's clearest week.`,
  alternates: { canonical: "/destinations", languages: { en: "/destinations", ko: "/ko/destinations" } },
};

export default function Page({ searchParams }: { searchParams: { from?: string } }) {
  const from = resolveOriginSlug(searchParams.from, "en", (slug) => Boolean(getCity(slug)));
  return <DestinationList lang="en" from={from} items={exploreItems()} />;
}
