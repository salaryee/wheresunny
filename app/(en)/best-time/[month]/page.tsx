import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MonthLanding } from "@/components/MonthLanding";
import { ogImage } from "@/lib/metadata";
import { MONTH_SLUGS, monthFromSlug, monthPath } from "@/lib/month-links";
import { monthSeo } from "@/lib/month-landing";

/**
 * `/best-time/february` — the English monthly landing page.
 *
 * Twelve pages, built at deploy time: the ranking is a fixed average of the same
 * weekly dataset every other page reads, so nothing here changes between deploys.
 * The Korean twin lives at `/ko/month/2`; both carry each other as hreflang and the
 * English address as x-default, the language a reader with neither locale gets.
 */
export const revalidate = 86400;
export const dynamicParams = false;

export function generateStaticParams() {
  return MONTH_SLUGS.map((month) => ({ month }));
}

export function generateMetadata({ params }: { params: { month: string } }): Metadata {
  const month = monthFromSlug(params.month);
  if (month === null) return { title: "Page not found" };

  const { title, description } = monthSeo(month, "en");
  return {
    title,
    description,
    alternates: {
      canonical: monthPath("en", month),
      languages: {
        en: monthPath("en", month),
        ko: monthPath("ko", month),
        "x-default": monthPath("en", month),
      },
    },
    openGraph: {
      title,
      description,
      url: monthPath("en", month),
      images: [{ url: ogImage("lang=en"), width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function Page({ params }: { params: { month: string } }) {
  const month = monthFromSlug(params.month);
  if (month === null) notFound();
  return <MonthLanding lang="en" month={month} />;
}
