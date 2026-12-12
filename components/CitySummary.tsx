"use client";

import { cityFaq, monthLines } from "@/lib/city-faq";
import type { City, Lang } from "@/lib/types";
import { WeatherGlyph } from "./WeatherGlyph";

/**
 * The crawlable block at the foot of a city page — closed until someone asks.
 *
 * It exists for the search that starts with "오사카 우기" or "osaka rainy season":
 * twelve one-line months and three questions, in text a crawler can read and a person
 * can open. The 52-week screen above is the product, so this sits *below* it, closed,
 * and is two 44px rows when nothing is open — the first screen is untouched.
 *
 * The same questions and answers go into the page's FAQPage JSON-LD
 * (`lib/city-faq.ts` `faqJsonLd`), so what Google indexes matches what is on the page.
 */
export function CitySummary({ city, lang, months: withMonths = true }: { city: City; lang: Lang; months?: boolean }) {
  const ko = lang === "ko";
  const months = monthLines(city, lang);
  const faqs = cityFaq(city, lang);

  return (
    <section
      aria-label={withMonths ? (ko ? "12개월 요약과 자주 묻는 질문" : "Twelve-month summary and questions") : ko ? "자주 묻는 질문" : "Questions travellers ask"}
      className="mt-7 overflow-hidden rounded-[18px] border border-line bg-white"
    >
      {withMonths ? (
      <details className="group px-4">
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 py-3 text-[13px] font-bold tracking-[-0.015em] text-[#334155] [&::-webkit-details-marker]:hidden">
          <span>
            {ko ? "12개월 한 줄 요약" : "Twelve months, one line each"}
            <span className="ml-1.5 font-semibold text-[#5A6678]">
              {ko ? "월별 날씨·비 오는 날·기온" : "sky · rain · temp"}
            </span>
          </span>
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0 text-[#5A6678] transition-transform group-open:rotate-180"
          >
            <path d="M5.5 9.5 12 16l6.5-6.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </summary>
        <ul className="m-0 mb-3 list-none border-t border-line-soft p-0">
          {months.map((row) => (
            <li
              key={row.m}
              className="grid grid-cols-[30px_1fr_auto] items-center gap-x-2 border-b border-line-soft py-[7px] text-[12.5px] last:border-b-0"
            >
              <span className="font-bold text-[#334155]">{ko ? `${row.m}월` : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][row.m - 1]}</span>
              <span className="flex min-w-0 items-center gap-1.5 font-semibold text-[#475569]">
                <WeatherGlyph tone={row.tone} size={15} />
                <span className="truncate">{row.label}</span>
              </span>
              <span className="whitespace-nowrap text-right font-medium text-[#64748B] tnum">
                {ko ? `주당 비 ${row.rainText}` : `${row.rainText} rain`}
                <span className="ml-1.5 text-[#475569]">
                  {row.tmax}°/{row.tmin}°
                </span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mb-3 mt-0 text-[12px] font-medium leading-[1.5] text-[#5A6678]">
          {ko
            ? `52주 격자의 주간 값을 달별로 평균한 값이에요. 비 오는 날은 1mm 이상 온 날 기준이에요.`
            : `Each month is the average of the year's weekly cells; a rainy day means 1 mm or more.`}
        </p>
      </details>
      ) : null}

      <details className={`group px-4 ${withMonths ? "border-t border-line-soft" : ""}`}>
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 py-3 text-[13px] font-bold tracking-[-0.015em] text-[#334155] [&::-webkit-details-marker]:hidden">
          <span>
            {ko ? "자주 묻는 질문" : "Questions travellers ask"}
            <span className="ml-1.5 font-semibold text-[#5A6678]">{ko ? "3가지" : "three"}</span>
          </span>
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0 text-[#5A6678] transition-transform group-open:rotate-180"
          >
            <path d="M5.5 9.5 12 16l6.5-6.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </summary>
        <dl className="m-0 mb-3 border-t border-line-soft pt-1">
          {faqs.map((f) => (
            <div key={f.q} className="border-b border-line-soft py-2.5 last:border-b-0">
              <dt className="text-[12.5px] font-bold leading-[1.45] text-[#334155] [word-break:keep-all]">{f.q}</dt>
              <dd className="m-0 mt-1 text-[12.5px] font-medium leading-[1.6] text-[#5A6678] [word-break:keep-all]">
                {f.a}
              </dd>
            </div>
          ))}
        </dl>
      </details>
    </section>
  );
}
