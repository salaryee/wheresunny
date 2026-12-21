import type { Metadata } from "next";
import { GuidesHub } from "@/components/GuidesHub";
import { ogImage } from "@/lib/metadata";

/** /guides — the hub for the twelve original weekly guides (sitemap: 1 URL per lang) */
export const revalidate = 86400;

const TITLE = "Travel weather guides by week: rain seasons, shoulder seasons, 2027 holidays";
const DESC =
  "Twelve original guides built from the same 52-week grid as WhereSunny's city pages — rain seasons, month-by-month comparisons, the 2027 Korean holiday weeks and how to read the numbers.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: {
    canonical: "/guides",
    languages: { en: "/guides", ko: "/ko/guides", "x-default": "/guides" },
  },
  openGraph: {
    title: TITLE,
    description: DESC,
    url: "/guides",
    images: [{ url: ogImage("lang=en"), width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: [ogImage("lang=en")] },
};

export default function Page() {
  return <GuidesHub lang="en" />;
}
