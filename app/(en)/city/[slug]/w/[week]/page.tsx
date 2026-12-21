import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CityScreen } from "@/components/CityScreen";
import { CITIES, getCity } from "@/lib/data";
import { cityWeekSeo } from "@/lib/seo";
import { ogImage } from "@/lib/metadata";

/**
 * One week of one city: `/city/bangkok/w/20`.
 *
 * The page exists so a week is a path rather than a query: a query makes a page
 * dynamic (Vercel then renders every view and caches nothing), and a week is a
 * shareable page in its own right. Old `?w=20` links are rewritten here by
 * middleware, so the address people already share keeps working.
 *
 * Nothing is built ahead of time (`generateStaticParams` is empty on purpose): the
 * first reader to open a city-week builds it, the ISR cache keeps it, and the CDN
 * serves everyone after that — a week of climate normals never changes.
 */
export const revalidate = 604800;

export function generateStaticParams() {
  return [] as { slug: string; week: string }[];
}

/** `w20`, `20` and `oct-w4` all name a week — the same parser the compare route uses */
function weekParam(raw: string): number {
  const digits = /^w?(\d{1,2})$/i.exec(raw);
  if (digits) {
    const n = Number(digits[1]);
    return n >= 1 && n <= 52 ? n : 0;
  }
  return 0;
}

export function generateMetadata({ params }: { params: { slug: string; week: string } }): Metadata {
  const city = getCity(params.slug);
  if (!city) return { title: "Destination not found" };
  const w = weekParam(params.week);
  if (!w) return { title: "Destination not found" };

  const { title, description } = cityWeekSeo(city, w, "en");
  return {
    title,
    description,
    // every city-week page (24,856 of them, including the 4 GSC-visible ones —
    // dubai/w/50 and perth/w/50 in both languages) is `noindex, follow`: thin
    // near-duplicates of the overview that only spend crawl budget. Its canonical
    // stays its own clean address so a returning reader or a re-open later lands on
    // the exact week they shared.
    robots: { index: false, follow: true },
    alternates: {
      canonical: `/city/${city.slug}/w/${w}`,
      languages: { en: `/city/${city.slug}/w/${w}`, ko: `/ko/city/${city.slug}/w/${w}`, "x-default": `/city/${city.slug}/w/${w}` },
    },
    openGraph: {
      title,
      description,
      url: `/city/${city.slug}/w/${w}`,
      images: [{ url: ogImage(`city=${city.slug}&w=w${w}&lang=en`), width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function Page({ params }: { params: { slug: string; week: string } }) {
  const city = getCity(params.slug);
  if (!city) notFound();
  const w = weekParam(params.week);
  if (!w) notFound();

  return <CityScreen city={city} lang="en" week={w} />;
}
