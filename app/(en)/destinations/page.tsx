import type { Metadata } from "next";
import { DestinationList } from "@/components/DestinationList";
import { exploreItems } from "@/lib/explore";
import { CITY_COUNT } from "@/lib/data";
import { defaultOrigin } from "@/lib/origin";
import { kstMonth } from "@/lib/format";

/** the explorer re-orders by month; the page itself is the same for every reader */
export const revalidate = 3600;

export const metadata: Metadata = {
  title: `Find sunny weeks across ${CITY_COUNT} destinations`,
  description:
    `Pick a travel month and see the driest, clearest of ${CITY_COUNT} destinations first — search by city or country, filter by region, and open each city's clearest week.`,
  alternates: { canonical: "/destinations", languages: { en: "/destinations", ko: "/ko/destinations", "x-default": "/destinations" } },
};

export default function Page() {
  return <DestinationList lang="en" initialFrom={defaultOrigin("en")} items={exploreItems("en")} month={kstMonth()} />;
}
