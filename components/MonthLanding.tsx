import Link from "next/link";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { CountryFlag } from "./CountryFlag";
import type { Lang } from "@/lib/types";
import { CITY_COUNT } from "@/lib/data";
import { SITE_URL } from "@/lib/metadata";
import { MONTHS_EN_LONG } from "@/lib/format";
import { monthNav, monthPath } from "@/lib/month-links";
import {
  cityLabel,
  monthCopy,
  monthMm,
  monthRainLabel,
  monthRows,
  monthTemp,
  regionNotes,
  rowWeek,
} from "@/lib/month-landing";

/**
 * The monthly landing screen, drawn on the server once per month and language.
 *
 * It is the explorer's month filter with an address of its own: the twenty driest
 * places of one month, each opening its city page, then the same month read by
 * region so the page says something a list of numbers cannot. Units are fixed to the
 * address — °C and mm on both `/best-time/…` and `/ko/month/…` (Phase 2 "A안",
 * 2026-12-21: the English address used to print °F/in and left one °C sentence in the
 * filter note; it now matches the dataset's °C/mm everywhere) — because the
 * client-side °C/°F switch runs after the HTML and a crawler only sees the HTML.
 *
 * The screen is deliberately the same shell as /destinations (`max-w-6xl`, the wide
 * header, white cards on the page background), so the two indexes read as one place.
 */
export function MonthLanding({ lang, month }: { lang: Lang; month: number }) {
  const ko = lang === "ko";
  const c = monthCopy(month, lang);
  const rows = monthRows(month, lang);
  const notes = regionNotes(month, lang);
  const base = ko ? "/ko" : "";
  const months = monthNav(lang);

  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: c.h1,
    url: `${SITE_URL}${monthPath(lang, month)}`,
    numberOfItems: rows.length,
    itemListElement: rows.map((r, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${SITE_URL}${base}/city/${r.city.slug}`,
      name: cityLabel(r.city, lang),
    })),
  };

  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-6xl px-4 pb-10 sm:px-6 lg:px-8">
        {/* the figures here are fixed to the address (°C/mm in both languages), so a
            °C/°F switch would move nothing on the page; it is left off rather than left dead.
            v2: language and unit live in the footer row (components/FooterSettings). */}
        <SiteHeader lang={lang} wide />

        <div className="pt-4 lg:pt-6">
          <p className="m-0 text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
            {ko ? `${month + 1}월 · ${CITY_COUNT}개 도시` : `${MONTHS_EN_LONG[month]} · ${CITY_COUNT} destinations`}
          </p>
          <h1 className="m-0 mt-1 max-w-[46rem] text-[24px] font-extrabold leading-[1.22] tracking-[-0.045em] text-[#0F1728] [word-break:keep-all] [text-wrap:balance] sm:text-[30px]">
            {c.h1}
          </h1>
          <p className="mb-0 mt-3 max-w-[46rem] text-[13.5px] font-semibold leading-[1.6] tracking-[-0.015em] text-[#334155] [word-break:keep-all] md:text-[15px]">
            {c.intro}
          </p>
          <p className="mb-0 mt-2 max-w-[46rem] text-[13px] font-semibold leading-[1.6] tracking-[-0.012em] text-[#475569] [word-break:keep-all] md:text-[14.5px]">
            {c.facts}
          </p>
        </div>

        <section className="mt-6">
          <h2 className="m-0 text-[17px] font-extrabold leading-[1.3] tracking-[-0.03em] text-[#0F1728] sm:text-[19px]">
            {c.listTitle}
          </h2>
          <p className="mb-0 mt-1 max-w-[46rem] text-[12.5px] font-semibold leading-[1.55] tracking-[-0.01em] text-[#64748B] [word-break:keep-all] md:text-[13.5px]">
            {c.listNote}
          </p>

          <ol className="m-0 mt-3 grid list-none grid-cols-1 gap-2 p-0 lg:grid-cols-2 lg:gap-3">
            {rows.map((r, i) => {
              const name = cityLabel(r.city, lang);
              const country = ko ? r.city.countryKo : r.city.countryEn;
              return (
                <li key={r.city.slug} className="min-w-0">
                  <Link
                    href={`${base}/city/${r.city.slug}`}
                    aria-label={`${name} — ${c.openCity}`}
                    className="flex min-w-0 items-center gap-[10px] rounded-[14px] border border-line bg-white px-[12px] py-[10px] no-underline shadow-[0_1px_2px_rgba(15,23,40,.04)] transition-colors hover:border-[#CBD5E1]"
                  >
                    <span className="tnum w-[18px] shrink-0 text-center text-[13px] font-extrabold text-[#64748B]">{i + 1}</span>
                    <CountryFlag cc={r.city.cc} className="shrink-0 text-[17px] leading-none" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-extrabold leading-[1.25] tracking-[-0.03em] text-[#0F1728]">
                        {name}
                      </span>
                      <span className="block truncate text-[12px] font-semibold leading-[1.35] text-[#64748B] tnum">
                        {country} · {rowWeek(r, lang)}
                        {ko ? " 가장 맑음" : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block whitespace-nowrap text-[13px] font-extrabold leading-[1.3] tracking-[-0.02em] text-[#0F1728] tnum">
                        {monthRainLabel(r.rain, lang)}
                      </span>
                      <span className="block whitespace-nowrap text-[12px] font-semibold leading-[1.35] text-[#475569] tnum">
                        {monthMm(r.mm, lang)} · {monthTemp(r.hi, lang)} / {monthTemp(r.lo, lang)}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="mt-8">
          <h2 className="m-0 text-[17px] font-extrabold leading-[1.3] tracking-[-0.03em] text-[#0F1728] sm:text-[19px]">
            {c.regionTitle}
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2 lg:gap-3">
            {notes.map((n) => (
              <div key={n.id} className="rounded-[14px] border border-line bg-white px-[14px] py-[12px] shadow-[0_1px_2px_rgba(15,23,40,.04)]">
                <h3 className="m-0 flex items-baseline justify-between gap-2 text-[14px] font-extrabold tracking-[-0.025em] text-[#0F1728]">
                  {n.label}
                  <span className="text-[12px] font-bold text-[#64748B] tnum">{n.count}</span>
                </h3>
                <p className="mb-0 mt-[5px] text-[12.5px] font-semibold leading-[1.62] tracking-[-0.008em] text-[#475569] [word-break:keep-all] md:text-[15px]">
                  {n.text}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-8">
          <h2 className="m-0 text-[15px] font-extrabold leading-[1.3] tracking-[-0.03em] text-[#0F1728]">{c.monthsTitle}</h2>
          <div className="mt-2 flex flex-wrap gap-[6px]">
            {months.map((m) => {
              const on = m.month === month;
              return (
                <Link
                  key={m.month}
                  href={monthPath(lang, m.month)}
                  aria-current={on ? "page" : undefined}
                  className={`inline-flex h-[36px] items-center rounded-full border px-[13px] text-[12.5px] font-bold leading-none tracking-[-0.02em] no-underline transition-colors tnum ${
                    on ? "border-[#0F1728] bg-[#0F1728] text-white" : "border-line bg-white text-[#334155] hover:border-[#CBD5E1]"
                  }`}
                >
                  {m.label}
                </Link>
              );
            })}
          </div>
          <Link
            href={`${base}/destinations`}
            className="mt-4 inline-flex h-[40px] items-center rounded-full border border-line bg-white px-[16px] text-[13px] font-bold tracking-[-0.02em] text-[#334155] no-underline hover:border-[#CBD5E1]"
          >
            {c.allDestinations}
          </Link>
        </section>

      </div>

      <SiteFooter lang={lang} column="max-w-6xl" />

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList) }} />
    </div>
  );
}
