import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HolidayDetailClient } from "@/components/HolidayDetailClient";
import { CITIES } from "@/lib/data";
import { computeHolidayPicks, detailDataOf, holidayChipOf, pickOptionOf } from "@/lib/holiday-detail";
import { cityIndex } from "@/lib/home-data";
import { defaultOrigin } from "@/lib/origin";

/**
 * v10 연휴(징검다리 포함) 전용 상세 — `/ko/holiday/{key}` (예: `/ko/holiday/holiday-2027-02-06?leave=3`).
 *
 * The key is the holiday chip's stable key from the home card (the anchor holiday's
 * date). `?leave=0..3` picks the leave option tab, `?from=` the departure city; both
 * are read on the server so the first paint already carries that option's picks.
 * The page is dynamic (it reads searchParams) and noindex·follow — a new,
 * programmatic page that should not compete with the city overviews in search yet.
 */
export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: { key: string } }): Metadata {
  const chip = holidayChipOf(params.key, "ko");
  if (!chip) return { title: "연휴를 찾을 수 없어요" };
  const title = `${chip.label} 어디로 갈까요?`;
  const description = `${chip.label} 기간에 비 걱정 없이 여행하기 좋은 도시를 날씨와 이동 시간으로 골랐어요.`;
  return {
    title,
    description,
    robots: { index: false, follow: true },
    alternates: { canonical: `/ko/holiday/${chip.key}` },
    openGraph: { title, description, url: `/ko/holiday/${chip.key}`, locale: "ko_KR" },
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
  const chip = holidayChipOf(params.key, "ko");
  if (!chip) notFound();
  const options = chip.options ?? [];
  if (!options.length) notFound();
  const leaveRaw = searchParams?.leave;
  const leaveDays = leaveRaw !== undefined && /^\d+$/.test(leaveRaw) ? Number(leaveRaw) : null;
  const option = pickOptionOf(options, { optKey: searchParams?.opt ?? null, leaveDays })!;
  const fromParam = searchParams?.from;
  const fromSlug = fromParam && CITIES.some((c) => c.slug === fromParam) ? fromParam : defaultOrigin("ko");
  const picks = computeHolidayPicks(chip, option, fromSlug, "ko", 20);

  return (
    <HolidayDetailClient
      lang="ko"
      data={detailDataOf(chip)}
      initialLeaveDays={option.leaveDays}
      initialPicks={picks}
      initialFrom={fromSlug}
      cityIndex={cityIndex()}
    />
  );
}
