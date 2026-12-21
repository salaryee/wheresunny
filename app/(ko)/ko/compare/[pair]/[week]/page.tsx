import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CompareClient } from "@/components/CompareClient";
import { resolvePair, resolveWeek } from "@/lib/data";
import { compareSeo } from "@/lib/seo";
import { ogImage } from "@/lib/metadata";
import { canonicalCompare, pairAddress } from "@/lib/compare-pairs";
import { isProtectedComparePair } from "@/lib/seo-allowlist";
import { CompareDeep } from "@/components/CompareDeep";

/**
 * A week of two cities never changes, so the answer is built the first time anyone
 * asks for it and kept: `generateStaticParams` is empty on purpose (that is what puts
 * the route in on-demand ISR mode rather than per-request rendering).
 */
export const revalidate = 604800;

export function generateStaticParams() {
  return [] as { pair: string; week: string }[];
}

/**
 * Korean mirror of the English route, and the same rules: only a whitelisted
 * pair is offered to a search engine (`noindex, follow` otherwise — a reader who
 * typed the pair still gets the answer, a crawler does not keep a thousand thin
 * permutations), the canonical is the alphabetical address whatever order the
 * reader arrived in, and a listed pair names its one listed week (`canonicalCompare`)
 * in `canonical` and `hreflang` however many weeks into it the reader came in.
 */
export function generateMetadata({
  params,
}: {
  params: { pair: string; week: string };
}): Metadata {
  const pair = resolvePair(params.pair);
  if (!pair) return { title: "비교 페이지를 찾을 수 없습니다" };
  const [a, b] = pair;
  const w = resolveWeek(params.week);
  const { title, description } = compareSeo(a, b, w, "ko");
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
      canonical: `/ko/compare/${address}/w${cw}`,
      languages: { en: `/compare/${address}/w${cw}`, ko: `/ko/compare/${address}/w${cw}`, "x-default": `/compare/${address}/w${cw}` },
    },
    openGraph: {
      title,
      description,
      url: `/ko/compare/${address}/w${cw}`,
      images: [{ url: ogImage(`pair=${address}&w=w${w}&lang=ko`), width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function Page({ params }: { params: { pair: string; week: string } }) {
  const pair = resolvePair(params.pair);
  if (!pair) notFound();
  const w = resolveWeek(params.week);
  const listed = isProtectedComparePair(params.pair) ? canonicalCompare(params.pair) : null;
  const deep = listed && listed.week === w ? <CompareDeep pair={listed.address} week={w} lang="ko" /> : undefined;
  return <CompareClient a={pair[0]} b={pair[1]} week={w} lang="ko" deep={deep} />;
}
