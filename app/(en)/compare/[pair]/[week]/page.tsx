import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CompareClient } from "@/components/CompareClient";
import { resolvePair, resolveWeek } from "@/lib/data";
import { compareSeo } from "@/lib/seo";
import { ogImage } from "@/lib/metadata";
import { canonicalCompare, pairAddress } from "@/lib/compare-pairs";
import { isProtectedComparePair } from "@/lib/seo-allowlist";
import { CompareDeep } from "@/components/CompareDeep";

export const revalidate = 604800;

export function generateStaticParams() {
  return [] as { pair: string; week: string }[];
}

/**
 * Every pair renders for the reader, but only the pairs in
 * `data/seo-compare-whitelist.json` are offered to a search engine.
 *
 * 239 destinations make 28,441 comparisons; a thousand of them would be thin
 * near-duplicates competing with each other and spending crawl budget the pages that
 * can rank need. So an unlisted pair answers `robots: noindex, follow` — the page
 * still works, and the crawler still follows its links to the cities it compares.
 *
 * The address is also fixed here: `paris-vs-london` and `london-vs-paris` are the
 * same comparison, so both canonicalise to the alphabetical one. That is what lets
 * the sitemap and a city page's "popular comparisons" link agree on one URL.
 *
 * A listed pair also has one *week* to be canonicalised to (`canonicalCompare`: the
 * drier city's first dry week, the week the sitemap lists and the city pages link at).
 * The other 51 weeks of that pair still render — a reader who lands on `…/w34` sees
 * week 34 — but they all name the listed week in `canonical` and `hreflang`, so one
 * comparison is one page to a search engine rather than 52 competing ones. An
 * unlisted pair keeps the week it was asked for: it is `noindex` anyway, and its
 * canonical only has to fold the two orders together.
 */
export function generateMetadata({
  params,
}: {
  params: { pair: string; week: string };
}): Metadata {
  const pair = resolvePair(params.pair);
  if (!pair) return { title: "Comparison not found" };
  const [a, b] = pair;
  const w = resolveWeek(params.week);
  const { title, description } = compareSeo(a, b, w, "en");
  // only the 16 protected pairs (lib/seo-allowlist.ts) are indexable while the site
  // is in its AdSense re-review window; every other pair is `noindex, follow` and
  // keeps the week it was asked for as its canonical (the two orders still fold)
  const allowed = isProtectedComparePair(params.pair);
  const listed = allowed ? canonicalCompare(params.pair) : null;
  const address = listed?.address ?? pairAddress(params.pair) ?? `${a.slug}-vs-${b.slug}`;
  const cw = listed?.week ?? w;
  return {
    title,
    description,
    robots: { index: allowed, follow: true },
    alternates: {
      canonical: `/compare/${address}/w${cw}`,
      languages: { en: `/compare/${address}/w${cw}`, ko: `/ko/compare/${address}/w${cw}`, "x-default": `/compare/${address}/w${cw}` },
    },
    openGraph: {
      title,
      description,
      url: `/compare/${address}/w${cw}`,
      images: [{ url: ogImage(`pair=${address}&w=w${w}&lang=en`), width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function Page({ params }: { params: { pair: string; week: string } }) {
  const pair = resolvePair(params.pair);
  if (!pair) notFound();
  const w = resolveWeek(params.week);
  // Phase 2: the 16 protected pairs carry their deep body on the canonical week
  // (the indexed URL) — every other week and pair stays the plain comparison screen.
  const listed = isProtectedComparePair(params.pair) ? canonicalCompare(params.pair) : null;
  const deep = listed && listed.week === w ? <CompareDeep pair={listed.address} week={w} lang="en" /> : undefined;
  return <CompareClient a={pair[0]} b={pair[1]} week={w} lang="en" deep={deep} />;
}
