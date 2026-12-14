import type { MetadataRoute } from "next";
import { CITIES } from "@/lib/data";
import { SITE_URL } from "@/lib/metadata";

// Datasets and pages change only when the weekly data is rebuilt, so lastModified is
// pinned to a fixed baseline date instead of the request time. A sitemap whose lastmod
// moves on every crawl tells search engines nothing about what actually changed.
const LAST_MODIFIED = new Date("2026-12-14T00:00:00Z");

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
    { url: `${SITE_URL}/destinations`, lastModified: LAST_MODIFIED, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE_URL}/ko/destinations`, lastModified: LAST_MODIFIED, changeFrequency: "weekly", priority: 0.5 },
    { url: `${SITE_URL}/about`, lastModified: LAST_MODIFIED, changeFrequency: "yearly", priority: 0.4 },
    { url: `${SITE_URL}/ko/about`, lastModified: LAST_MODIFIED, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/data`, lastModified: LAST_MODIFIED, changeFrequency: "yearly", priority: 0.4 },
    { url: `${SITE_URL}/ko/data`, lastModified: LAST_MODIFIED, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/privacy`, lastModified: LAST_MODIFIED, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/ko/privacy`, lastModified: LAST_MODIFIED, changeFrequency: "yearly", priority: 0.3 },
    ...cities,
  ];
}
