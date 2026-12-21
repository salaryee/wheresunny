import Link from "next/link";
import { notFound } from "next/navigation";
import { guideBySlug, guideHref, guidesHubHref } from "@/lib/phase2";
import type { Lang } from "@/lib/types";
import { BodyParagraphs, DatesBlock, FaqList, Inline, SectionHeading, TableBlock } from "./DeepParts";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

/**
 * One original guide (/guides/[slug] · /ko/guides/[slug]) — static editorial text
 * built only from data/weekly.json by scripts/build_phase2_guides.py. Every guide
 * carries a two-line conclusion, sections (with a table where it helps), a separate
 * "data and dates" block (aggregated 2026-01 vs reviewed 2026-12) and two FAQs.
 */
export function GuideArticle({ slug, lang }: { slug: string; lang: Lang }) {
  const rec = guideBySlug(slug);
  if (!rec) notFound();
  const d = rec[lang];
  const ko = lang === "ko";
  const hub = guidesHubHref(lang);

  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-3xl px-4 pb-10 sm:px-6">
        <SiteHeader lang={lang} wide />

        <nav aria-label={ko ? "위치" : "Breadcrumb"} className="mt-4 flex items-center gap-1.5 text-[12.5px] font-bold text-[#475569]">
          <Link href={hub} className="no-underline">
            {ko ? "가이드" : "Guides"}
          </Link>
          <span aria-hidden="true" className="text-[#8A97A8]">
            ›
          </span>
          <span className="min-w-0 truncate text-[#64748B]">{d.title}</span>
        </nav>

        <article className="mt-3">
          <h1 className="m-0 max-w-[26ch] text-[25px] font-extrabold leading-[1.25] tracking-[-0.045em] text-[#0F1728] [word-break:keep-all] sm:text-[31px]">
            {d.title}
          </h1>
          <p className="m-0 mt-2.5 max-w-[60ch] text-[15px] font-semibold leading-[1.6] tracking-[-0.015em] text-[#475569] [word-break:keep-all] sm:text-[16px]">
            {d.dek}
          </p>
          <p className="m-0 mt-2 text-[12px] font-semibold text-[#64748B] tnum">
            {ko ? "집계 2026-01 · 검토·갱신 2026-12 · WhereSunny" : "Data 2026-01 · Reviewed & updated 2026-12 · WhereSunny"}
          </p>

          {d.conclusion.length ? (
            <section
              aria-label={ko ? "결론" : "The verdict"}
              className="mt-5 rounded-[18px] border border-line bg-white px-4 py-4 shadow-[0_1px_2px_rgba(15,23,40,.04)] sm:px-5"
            >
              {d.conclusion.map((c, i) => (
                <p
                  key={i}
                  className={`m-0 ${
                    i > 0 ? "mt-2" : ""
                  } max-w-[65ch] text-[16px] leading-[1.65] tracking-[-0.015em] text-[#334155] tnum sm:text-[17px] ${
                    ko ? "[word-break:keep-all]" : ""
                  } ${i === 0 ? "font-extrabold text-[#0F1728]" : "font-medium"}`}
                >
                  <Inline text={c} />
                </p>
              ))}
            </section>
          ) : null}

          {d.intro.length ? (
            <div className="mt-4">
              <BodyParagraphs paragraphs={d.intro} lang={lang} />
            </div>
          ) : null}

          {d.sections.map((sec, i) => (
            <section key={i} aria-labelledby={`gs-${i}`} className="mt-8">
              <SectionHeading>
                <span id={`gs-${i}`}>{sec.heading}</span>
              </SectionHeading>
              {sec.table ? (
                <TableBlock table={{ ...sec.table, title: "" }} lang={lang} />
              ) : null}
              {sec.paragraphs.length ? (
                <div className="mt-1">
                  <BodyParagraphs paragraphs={sec.paragraphs} lang={lang} />
                </div>
              ) : null}
            </section>
          ))}

          <DatesBlock dates={d.dates} lang={lang} />

          <FaqList title={d.faqTitle} faq={d.faq} lang={lang} />

          {d.related.length || (d.extraLinks && d.extraLinks.length) ? (
            <section aria-label={d.relatedTitle} className="mt-8 max-w-[65ch]">
              <SectionHeading>{d.relatedTitle}</SectionHeading>
              <ul className="m-0 mt-3 flex list-none flex-wrap gap-2 p-0">
                {[...d.related, ...(d.extraLinks ?? [])].map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="inline-flex min-h-[40px] items-center rounded-full border border-line bg-white px-3.5 text-[13px] font-bold leading-[1.35] tracking-[-0.015em] text-[#0F1728] no-underline [word-break:keep-all] transition-colors hover:border-[#CBD5E1]"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <p className="m-0 mt-8">
            <Link
              href={hub}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-[13.5px] font-bold text-[#1D4ED8] no-underline"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M15 5.5 8.5 12 15 18.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {ko ? "가이드 전체 보기" : "All guides"}
            </Link>
          </p>
        </article>

        <SiteFooter lang={lang} wide className="mt-6" />
      </div>
    </div>
  );
}
