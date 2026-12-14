import type { MetadataRoute } from "next";
import { CITIES, getCity } from "@/lib/data";
import { SITE_URL } from "@/lib/metadata";
import { MONTH_SLUGS, monthPath } from "@/lib/month-links";
import { timingOf } from "@/lib/timing";

// Datasets and pages change only when the weekly data is rebuilt, so lastModified is
// pinned to a fixed baseline date instead of the request time. A sitemap whose lastmod
// moves on every crawl tells search engines nothing about what actually changed.
const LAST_MODIFIED = new Date("2026-12-14T00:00:00Z");

/**
 * The head-to-head pages worth handing to a search engine: pairs travellers actually
 * compare (Bangkok or Da Nang, Osaka or Tokyo, Paris or London). A compare page needs a
 * week in its address, so each pair is listed at the first week of the drier city's
 * driest run — the week the page itself recommends, not an arbitrary default.
 */
const COMPARE_PAIRS: [string, string][] = [
  ["bangkok", "da-nang"],
  ["bali-seminyak", "phuket"],
  ["osaka", "tokyo"],
  ["paris", "london"],
  ["rome", "barcelona"],
  ["cancun", "bali-seminyak"],
  ["singapore", "bangkok"],
  ["honolulu", "bali-seminyak"],
  ["sydney", "melbourne"],
  ["dubai", "istanbul"],
  ["new-york", "las-vegas"],
  ["taipei", "seoul"],
];

function comparePages() {
  const out: MetadataRoute.Sitemap = [];
  for (const [a, b] of COMPARE_PAIRS) {
    const city = getCity(a);
    if (!city) continue;
    const week = timingOf(city).dry.a;
    out.push(
      {
        url: `${SITE_URL}/compare/${a}-vs-${b}/w${week}`,
        lastModified: LAST_MODIFIED,
        changeFrequency: "monthly",
        priority: 0.5,
      },
      {
        url: `${SITE_URL}/ko/compare/${a}-vs-${b}/w${week}`,
        lastModified: LAST_MODIFIED,
        changeFrequency: "monthly",
        priority: 0.4,
      }
    );
  }
  return out;
}

/** the twelve monthly landing pages in each language — a search box of its own per month */
function monthPages(): MetadataRoute.Sitemap {
  return MONTH_SLUGS.flatMap((_, m) => [
    {
      url: `${SITE_URL}${monthPath("en", m)}`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    },
    {
      url: `${SITE_URL}${monthPath("ko", m)}`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    },
  ]);
}

export default function sitemap(): MetadataRoute.Sitemap {
  const cities = CITIES.flatMap((c) => [
    {
      url: `${SITE_URL}/city/${c.slug}`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/ko/city/${c.slug}`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    },
  ]);

  return [
    { url: SITE_URL, lastModified: LAST_MODIFIED, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/ko`, lastModified: LAST_MODIFIED, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/destinations`, lastModified: LAST_MODIFIED, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/ko/destinations`, lastModified: LAST_MODIFIED, changeFrequency: "weekly", priority: 0.6 },
    ...monthPages(),
    ...comparePages(),
    { url: `${SITE_URL}/about`, lastModified: LAST_MODIFIED, changeFrequency: "yearly", priority: 0.4 },
    { url: `${SITE_URL}/ko/about`, lastModified: LAST_MODIFIED, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/data`, lastModified: LAST_MODIFIED, changeFrequency: "yearly", priority: 0.4 },
    { url: `${SITE_URL}/ko/data`, lastModified: LAST_MODIFIED, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/privacy`, lastModified: LAST_MODIFIED, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/ko/privacy`, lastModified: LAST_MODIFIED, changeFrequency: "yearly", priority: 0.3 },
    ...cities,
  ];
}
