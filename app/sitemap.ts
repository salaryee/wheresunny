import type { MetadataRoute } from "next";
import { CITIES } from "@/lib/data";
import { SITE_URL } from "@/lib/metadata";
import { MONTH_SLUGS, monthPath } from "@/lib/month-links";
import { canonicalCompare } from "@/lib/compare-pairs";
import { TIER1_CITY_SLUGS, PROTECTED_COMPARE_PAIRS } from "@/lib/seo-allowlist";
import { allGuides } from "@/lib/phase2";

// Datasets and pages change only when the weekly data is rebuilt, so lastModified is
// pinned to a fixed baseline date instead of the request time. A sitemap whose lastmod
// moves on every crawl tells search engines nothing about what actually changed.
// 2026-12-21: Phase 2 expansion — guam (+2), guides hub (+2) and 12 guides ×2 (+24): 172 → 200 URLs.
const LAST_MODIFIED = new Date("2026-12-21T00:00:00Z");

/**
 * The head-to-head pages worth handing to a search engine — the 16 protected pairs in
 * `lib/seo-allowlist.ts`. Every other comparison still renders for a reader but says
 * `noindex, follow` and stays out of here.
 *
 * A compare page needs a week in its address, so each pair is listed at the week the
 * pair is linked at everywhere else: the first week of the drier city's dry run
 * (`canonicalCompare`), the same one the compare page names in `canonical`/`hreflang`
 * and the same one a weekless `/compare/[pair]` redirects to, so a crawler sees one
 * URL per comparison.
 */
function comparePages(): MetadataRoute.Sitemap {
  const out: MetadataRoute.Sitemap = [];
  for (const pair of PROTECTED_COMPARE_PAIRS) {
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

/** the guide hub + twelve original guides in each language — 2 + 24 = 26 URLs */
function guidePages(): MetadataRoute.Sitemap {
  const hubs: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/guides`, lastModified: LAST_MODIFIED, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/ko/guides`, lastModified: LAST_MODIFIED, changeFrequency: "monthly", priority: 0.6 },
  ];
  const guides = allGuides("en").flatMap((g) => [
    {
      url: `${SITE_URL}/guides/${g.slug}`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/ko/guides/${g.slug}`,
      lastModified: LAST_MODIFIED,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    },
  ]);
  return [...hubs, ...guides];
}

/** `/about`, `/data`, `/privacy`, `/terms`, `/contact` — both languages, 10 URLs */
function policyPages(): MetadataRoute.Sitemap {
  return ["about", "data", "privacy", "terms", "contact"].flatMap((path) => [
    { url: `${SITE_URL}/${path}`, lastModified: LAST_MODIFIED, changeFrequency: "yearly" as const, priority: 0.4 },
    { url: `${SITE_URL}/ko/${path}`, lastModified: LAST_MODIFIED, changeFrequency: "yearly" as const, priority: 0.3 },
  ]);
}

export default function sitemap(): MetadataRoute.Sitemap {
  // Tier 1 city overviews only — 52 cities × 2 languages = 104 URLs (guam joined in
  // Phase 2, 2026-12-21). The other city pages stay reachable but answer
  // `noindex, follow` (lib/seo-allowlist.ts).
  // Total after Phase 2: 4 top + 24 months + 10 policy + 104 cities + 32 compares
  // + 26 guide URLs (hub 2 + 12×2) = exactly 200.
  const tier1 = new Set<string>(TIER1_CITY_SLUGS);
  const cities = CITIES.filter((c) => tier1.has(c.slug)).flatMap((c) => [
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
    ...policyPages(),
    ...cities,
    ...comparePages(),
    ...guidePages(),
  ];
}
