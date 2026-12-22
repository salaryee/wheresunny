import { v3 } from "@/lib/v3";
import { monthPath } from "@/lib/month-links";
import type { Lang } from "@/lib/types";
import { FooterSettings } from "./FooterSettings";

/**
 * One footer on every screen (home, city, explorer, compare): what the product can
 * and cannot promise, then 소개 · 데이터 · 이용약관 · 개인정보 · 문의.
 *
 * The line above the links used to be a promise ("비 없는 여행 일정을 찾아드려요")
 * that the data does not keep — a 10-year normal cannot rule out a shower in a clear
 * week. It now says what the reader is actually getting: rainy *seasons* are
 * avoidable, individual days are not, and that alone is what decides whether a trip
 * fails. Links stay where they were, directly under it.
 *
 * Five links now, so the row wraps instead of shrinking: on a 390 px and a 360 px
 * phone the labels sit on one line with room to spare, and `flex-wrap` (with `gap-y`)
 * keeps that true if a translation of a label grows — a wrapped link drops to a second
 * row rather than pushing the row past the screen and scrolling sideways.
 *
 * `wide` matches the home's `max-w-6xl` column; `note={false}` is for the home, which
 * carries the data note as its own card above and would otherwise say it twice.
 *
 * toss-flat v2 (2026-12-22): the language and temperature controls moved out of the
 * header down to here — one quiet row under the links (`🌐 한국어 · °C` / `English · °C`)
 * that opens the locale/unit sheet (components/FooterSettings).
 */
export function SiteFooter({
  lang,
  className = "",
  wide = false,
  note = true,
}: {
  lang: Lang;
  className?: string;
  wide?: boolean;
  note?: boolean;
}) {
  const s = v3(lang);
  const base = lang === "ko" ? "/ko" : "";
  const links = [
    { href: `${base}/guides`, label: lang === "ko" ? "가이드" : "Guides" },
    { href: `${base}/about`, label: s.about },
    { href: `${base}/data`, label: s.data },
    { href: `${base}/terms`, label: s.terms },
    { href: `${base}/privacy`, label: s.privacy },
    { href: `${base}/contact`, label: s.contact },
  ];
  return (
    <footer className={`mt-6 text-center ${className}`}>
      {note ? (
        <p
          className={`mx-auto m-0 text-t12 font-semibold leading-[1.6] text-[#475569] [word-break:keep-all] [text-wrap:balance] ${
            wide ? "max-w-[520px]" : "max-w-[340px]"
          }`}
        >
          {s.foot}
        </p>
      ) : null}
      <nav
        aria-label={lang === "ko" ? "안내 페이지" : "Site pages"}
        className={`flex flex-wrap justify-center gap-x-3 gap-y-1 text-t12 font-semibold leading-[1.6] ${
          note ? "mt-2" : ""
        }`}
      >
        {links.map((l) => (
          <a key={l.href} href={l.href} className="text-[#475569] no-underline underline-offset-2">
            {l.label}
          </a>
        ))}
      </nav>
      <div className="mt-[8px] flex flex-wrap items-center justify-center gap-x-[2px] text-t12 font-bold leading-none text-[#475569]">
        {/* keep the monthly landing pages and the guides hub linked from every page
            (the home's old bottom sections were removed 2026-12-23; SEO internal links stay) */}
        <a
          href={monthPath(lang, 0)}
          className="inline-flex h-[40px] items-center rounded-chip px-[6px] font-bold text-[#475569] no-underline transition-colors hover:text-[#0F1728] active:bg-[#F2F4F6]"
        >
          {lang === "ko" ? "월별 날씨" : "Monthly weather"}
        </a>
        <span aria-hidden="true" className="text-[#CBD5E1]">
          ·
        </span>
        <a
          href={`${base}/guides`}
          className="inline-flex h-[40px] items-center rounded-chip px-[6px] font-bold text-[#475569] no-underline transition-colors hover:text-[#0F1728] active:bg-[#F2F4F6]"
        >
          {lang === "ko" ? "여행 가이드" : "Travel guides"}
        </a>
        <span aria-hidden="true" className="text-[#CBD5E1]">
          ·
        </span>
        <FooterSettings lang={lang} />
      </div>
    </footer>
  );
}
