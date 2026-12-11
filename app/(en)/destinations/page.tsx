import type { Metadata } from "next";
import { DestinationList } from "@/components/DestinationList";
import { getCity } from "@/lib/data";
import { resolveOriginSlug } from "@/lib/origin";

export const metadata: Metadata = {
  title: "All 246 destinations",
  description:
    "Every WhereSunny destination by region, each with its two clearest weeks of the year. 52 weeks built from WMO climate normals and NASA weekly data.",
  alternates: { canonical: "/destinations", languages: { en: "/destinations", ko: "/ko/destinations" } },
};

export default function Page({ searchParams }: { searchParams: { from?: string } }) {
  const from = resolveOriginSlug(searchParams.from, "en", (slug) => Boolean(getCity(slug)));
  return <DestinationList lang="en" from={from} />;
}
