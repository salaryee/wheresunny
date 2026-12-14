import type { MetadataRoute } from "next";
import { CITIES } from "@/lib/data";
import { SITE_URL } from "@/lib/metadata";
import { MONTH_SLUGS, monthPath } from "@/lib/month-links";
import { COMPARE_WHITELIST, canonicalCompare } from "@/lib/compare-pairs";

// Datasets and pages change only when the weekly data is rebuilt, so lastModified is
// pinned to a fixed baseline date instead of the request time. A sitemap whose lastmod
// moves on every crawl tells search engines nothing about what actually changed.
const LAST_MODIFIED = new Date("2026-12-14T00:00:00Z");

/**
 * The head-to-head pages worth handing to a search engine — the same 195 pairs the
 * compare route lets an engine keep (`data/seo-compare-whitelist.json`). A compare
 * page needs a week in its address, so each pair is listed at the week the pair is
 * linked at everywhere else: the first week of the drier city's dry run.
 *
 * Listing a pair here and answering `index` on it are one decision. A pair outside
 * the list renders for a reader but says `noindex, follow`, so the sitemap never has
 * to carry the 28,000 permutations nobody searches for.
 *
 * The line printed here is the pair's canonical address (`canonicalCompare`), the same
 * one the compare page names in its `canonical`/`hreflang` and the same one a
 * weekless `/compare/[pair]` redirects to, so a crawler sees one URL per comparison.
 */
function comparePages(): MetadataRoute.Sitemap {
  const out: MetadataRoute.Sitemap = [];
  for (const pair of COMPARE_WHITELIST) {
    const canon = canonicalCompare(pair);
    if (!canon) continue;
    out.push(
      {
        url: `${SITE_URL}/compare/${canon.address}/w${canon.week}`,
        lastModified: LAST_MODIFIED,
        changeFrequency: "monthly",
        priority: 0.5,
      },
      {
        url: `${SITE_URL}/ko/compare/${canon.address}/w${canon.week}`,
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
