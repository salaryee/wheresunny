import Link from "next/link";
import { allGuides, guideHref } from "@/lib/phase2";
import type { Lang } from "@/lib/types";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { ArrowRight } from "./ArrowRight";

/**
 * The guide hub — /guides and /ko/guides. Twelve original guides, each built from
 * the same 52-week grid as the city pages. The hub itself is indexable and is listed
 * in the sitemap with the twelve guide URLs (26 guide URLs in both languages).
 */
export function GuidesHub({ lang }: { lang: Lang }) {
  const ko = lang === "ko";
  const guides = allGuides(lang);
  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-4xl px-4 pb-10 sm:px-6">
        <SiteHeader lang={lang} wide />

        <header className="mt-5 max-w-[65ch]">
          <h1 className="m-0 text-[26px] font-extrabold leading-[1.22] tracking-[-0.045em] text-[#0F1728] [word-break:keep-all] sm:text-[32px]">
            {ko ? "WhereSunny 가이드" : "WhereSunny guides"}
          </h1>
          <p className="m-0 mt-2.5 text-[15px] font-semibold leading-[1.65] tracking-[-0.015em] text-[#475569] [word-break:keep-all] sm:text-[16px]">
            {ko
              ? "52주 격자와 같은 10년 주간 평균으로 쓴 여행 가이드 12편이에요. 비 시즌, 어깨철, 2027 연휴, 그리고 이 사이트 숫자 읽는 법까지 주 단위로 정리했어요."
              : "Twelve editorial guides written from the same 52-week grid and 10-year weekly normals the city pages use — rain seasons, shoulder seasons, the 2027 holiday weeks and how to read the numbers here."}
          </p>
          <p className="m-0 mt-2 text-[12px] font-semibold text-[#64748B] tnum">
            {ko ? "집계 2026-01 · NASA POWER 2016–2025 · WMO 1991–2020 · 검토·갱신 2026-12" : "Data 2026-01 · NASA POWER 2016–2025 · WMO 1991–2020 · Reviewed & updated 2026-12"}
          </p>
        </header>

        <ul className="m-0 mt-6 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2">
          {guides.map((g) => (
            <li key={g.slug}>
              <Link
                href={guideHref(lang, g.slug)}
                className="flex h-full flex-col rounded-[18px] border border-line bg-white px-4 py-4 no-underline shadow-[0_1px_2px_rgba(15,23,40,.04)] transition-colors hover:border-[#CBD5E1]"
              >
                <span className="text-[16px] font-extrabold leading-[1.35] tracking-[-0.03em] text-[#0F1728] [word-break:keep-all] sm:text-[17px]">
                  {g.title}
                </span>
                <span className="mt-1.5 text-[13.5px] font-medium leading-[1.6] tracking-[-0.01em] text-[#475569] [word-break:keep-all]">
                  {g.dek}
                </span>
                <span className="mt-3 inline-flex items-center gap-1 text-[12px] font-bold text-[#1D4ED8]">
                  {ko ? "가이드 읽기" : "Read the guide"}
                  <ArrowRight size={11} className="shrink-0" />
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <SiteFooter lang={lang} wide className="mt-8" />
      </div>
    </div>
  );
}
