import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HolidayDetailClient } from "@/components/HolidayDetailClient";
import { CITIES } from "@/lib/data";
import { computeHolidayPicks, detailDataOf, holidayChipOf, pickOptionOf } from "@/lib/holiday-detail";
import { cityIndex } from "@/lib/home-data";
import { defaultOrigin } from "@/lib/origin";

/**
 * v10 holiday detail — `/holiday/{key}` (English). The key is the holiday chip's
 * stable key for the US holiday file; `?leave=` and `?from=` behave as on `/ko`.
 */
export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: { key: string } }): Metadata {
  const chip = holidayChipOf(params.key, "en");
  if (!chip) return { title: "Holiday not found" };
  const title = `Where to go for ${chip.label}?`;
  const description = `Sunny places to travel over ${chip.label}, ranked by weather, popularity and travel time.`;
  return {
    title,
    description,
    robots: { index: false, follow: true },
    alternates: { canonical: `/holiday/${chip.key}` },
    openGraph: { title, description, url: `/holiday/${chip.key}`, locale: "en_US" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default function Page({
  params,
  searchParams,
}: {
  params: { key: string };
  searchParams?: { leave?: string; opt?: string; from?: string };
}) {
  const chip = holidayChipOf(params.key, "en");
  if (!chip) notFound();
  const options = chip.options ?? [];
  if (!options.length) notFound();
  const leaveRaw = searchParams?.leave;
  const leaveDays = leaveRaw !== undefined && /^\d+$/.test(leaveRaw) ? Number(leaveRaw) : null;
  const option = pickOptionOf(options, { optKey: searchParams?.opt ?? null, leaveDays })!;
  const fromParam = searchParams?.from;
  const fromSlug = fromParam && CITIES.some((c) => c.slug === fromParam) ? fromParam : defaultOrigin("en");
  const picks = computeHolidayPicks(chip, option, fromSlug, "en", 20);

  return (
    <HolidayDetailClient
      lang="en"
      data={detailDataOf(chip)}
      initialLeaveDays={option.leaveDays}
      initialPicks={picks}
      initialFrom={fromSlug}
      cityIndex={cityIndex()}
    />
  );
}
