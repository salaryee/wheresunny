import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuideArticle } from "@/components/GuideArticle";
import { ogImage } from "@/lib/metadata";
import { allGuides, guideBySlug } from "@/lib/phase2";

/** /guides/[slug] — 12 original guides, statically built from data/phase2-guides.json */
export const revalidate = 86400;

export function generateStaticParams() {
  return allGuides("en").map((g) => ({ slug: g.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const g = guideBySlug(params.slug);
  if (!g) return { title: "Guide not found" };
  const d = g.en;
  return {
    title: d.title,
    description: d.dek,
    robots: { index: true, follow: true },
    alternates: {
      canonical: `/guides/${g.slug}`,
      languages: { en: `/guides/${g.slug}`, ko: `/ko/guides/${g.slug}`, "x-default": `/guides/${g.slug}` },
    },
    openGraph: {
      type: "article",
      title: d.title,
      description: d.dek,
      url: `/guides/${g.slug}`,
      images: [{ url: ogImage("lang=en"), width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image", title: d.title, description: d.dek, images: [ogImage("lang=en")] },
  };
}

export default function Page({ params }: { params: { slug: string } }) {
  const g = guideBySlug(params.slug);
  if (!g) notFound();
  const ld = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: g.en.faq.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <GuideArticle slug={params.slug} lang="en" />
    </>
  );
}
