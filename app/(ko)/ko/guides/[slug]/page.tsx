import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuideArticle } from "@/components/GuideArticle";
import { ogImage } from "@/lib/metadata";
import { allGuides, guideBySlug } from "@/lib/phase2";

/** /ko/guides/[slug] — 가이드 12편, data/phase2-guides.json에서 정적 생성 */
export const revalidate = 86400;

export function generateStaticParams() {
  return allGuides("ko").map((g) => ({ slug: g.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const g = guideBySlug(params.slug);
  if (!g) return { title: "가이드를 찾을 수 없어요" };
  const d = g.ko;
  return {
    title: d.title,
    description: d.dek,
    robots: { index: true, follow: true },
    alternates: {
      canonical: `/ko/guides/${g.slug}`,
      languages: { en: `/guides/${g.slug}`, ko: `/ko/guides/${g.slug}`, "x-default": `/guides/${g.slug}` },
    },
    openGraph: {
      type: "article",
      title: d.title,
      description: d.dek,
      url: `/ko/guides/${g.slug}`,
      images: [{ url: ogImage("lang=ko"), width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image", title: d.title, description: d.dek, images: [ogImage("lang=ko")] },
  };
}

export default function Page({ params }: { params: { slug: string } }) {
  const g = guideBySlug(params.slug);
  if (!g) notFound();
  const ld = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: g.ko.faq.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <GuideArticle slug={params.slug} lang="ko" />
    </>
  );
}
