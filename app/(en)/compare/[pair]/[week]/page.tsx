import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CompareClient } from "@/components/CompareClient";
import { resolvePair, resolveWeek } from "@/lib/data";
import { compareSeo } from "@/lib/seo";
import { ogImage } from "@/lib/metadata";
import { isIndexablePair, pairAddress } from "@/lib/compare-pairs";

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
  const address = pairAddress(params.pair) ?? `${a.slug}-vs-${b.slug}`;
  return {
    title,
    description,
    robots: { index: isIndexablePair(params.pair), follow: true },
    alternates: {
      canonical: `/compare/${address}/w${w}`,
      languages: { en: `/compare/${address}/w${w}`, ko: `/ko/compare/${address}/w${w}`, "x-default": `/compare/${address}/w${w}` },
    },
    openGraph: {
      title,
      description,
      url: `/compare/${address}/w${w}`,
      images: [{ url: ogImage(`pair=${address}&w=w${w}&lang=en`), width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function Page({ params }: { params: { pair: string; week: string } }) {
  const pair = resolvePair(params.pair);
  if (!pair) notFound();
  const w = resolveWeek(params.week);
  return <CompareClient a={pair[0]} b={pair[1]} week={w} lang="en" />;
}
