import { v3 } from "@/lib/v3";
import { monthPath } from "@/lib/month-links";
import type { Lang } from "@/lib/types";
import { SunLogo } from "./Brand";
import { FooterSettings } from "./FooterSettings";

/**
 * One footer on every screen (home, city, explorer, compare, guides, docs):
 * Toss-securities style full-bleed light grey (#F2F4F6) block, left aligned.
 *
 *   1. small grey WhereSunny wordmark (still mono sun mark)
 *   2. the notice — what the numbers can and cannot promise (always shown; the
 *      home's own one-line NASA POWER note was removed 2026-12-23)
 *   3. the link row, thin `|` dividers, `개인정보` bold/dark like Toss
 *   4. `월별 날씨 · 🌐 한국어 · °C` — monthly landing link + the locale/unit sheet
 *
 * Full bleed without `w-screen` (which would overflow by the desktop scrollbar
 * width): the footer is rendered as a direct child of the page's outer
 * `min-h-screen` wrapper, outside the padded column, and carries its own inner
 * column that matches the page's width (`column`).
 */
export function SiteFooter({
  lang,
  className = "",
  column = "max-w-[680px]",
  note = true,
}: {
  lang: Lang;
  className?: string;
  /** max-width class of the inner column — matches the page's own column */
  column?: string;
  /** the notice line (default on everywhere, home included) */
  note?: boolean;
}) {
  const s = v3(lang);
  const base = lang === "ko" ? "/ko" : "";
  const links = [
    { href: `${base}/guides`, label: lang === "ko" ? "가이드" : "Guides" },
    { href: `${base}/about`, label: s.about },
    { href: `${base}/data`, label: s.data },
    { href: `${base}/terms`, label: s.terms },
    { href: `${base}/privacy`, label: s.privacy, strong: true },
    { href: `${base}/contact`, label: s.contact },
  ];
  return (
    <footer className={`w-full bg-[#F2F4F6] text-left ${className}`}>
      <div className={`mx-auto w-full ${column} px-5 pb-10 pt-8`}>
        <a
          href={base || "/"}
          aria-label={lang === "ko" ? "WhereSunny 홈" : "WhereSunny home"}
          className="inline-flex items-center gap-[6px] text-[#8B95A1] no-underline"
        >
          <SunLogo size={18} mono />
          <span className="text-t16 font-[780] leading-none">WhereSunny</span>
        </a>

        {note ? (
          <p className="m-0 mt-[12px] max-w-[520px] text-t12 font-semibold leading-[1.65] text-[#4E5968] [word-break:keep-all]">
            {s.foot}
          </p>
        ) : null}

        <nav
          aria-label={lang === "ko" ? "안내 페이지" : "Site pages"}
          className="mt-[14px] flex flex-wrap items-center gap-y-[2px] text-t12 font-semibold leading-[1.6]"
        >
          {links.map((l, i) => (
            <span key={l.href} className="inline-flex items-center">
              {i > 0 ? (
                <span aria-hidden="true" className="mx-[7px] text-[#CBD5E1]">
                  |
                </span>
              ) : null}
              <a
                href={l.href}
                className={`no-underline underline-offset-2 hover:underline ${
                  l.strong ? "font-bold text-[#333D4B]" : "text-[#4E5968] hover:text-[#333D4B]"
                }`}
              >
                {l.label}
              </a>
            </span>
          ))}
        </nav>

        <div className="mt-[10px] flex flex-wrap items-center gap-x-[2px] text-t12 font-bold leading-none text-[#4E5968]">
          {/* keep the monthly landing pages linked from every page (the guides hub is
              already in the link row above; the home's old bottom sections were removed 2026-12-23) */}
          <a
            href={monthPath(lang, 0)}
            className="inline-flex h-[40px] items-center rounded-chip px-[6px] font-bold text-[#4E5968] no-underline transition-colors hover:text-[#333D4B] active:bg-[#E5E8EB]"
          >
            {lang === "ko" ? "월별 날씨" : "Monthly weather"}
          </a>
          <span aria-hidden="true" className="text-[#CBD5E1]">
            ·
          </span>
          <FooterSettings lang={lang} />
        </div>
      </div>
    </footer>
  );
}
