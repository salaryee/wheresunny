"use client";

import { usePathname, useRouter } from "next/navigation";
import { useUnit } from "./UnitProvider";
import { monthFromNumber, monthFromSlug, monthPath } from "@/lib/month-links";
import type { Lang } from "@/lib/types";

/**
 * °C / °F.
 *
 * `inline` is the city screen's version: the row that holds the compare button has
 * no room for a second pill, and the unit is a preference, not an action — so there
 * it is two plain words with a slash between them, and the chosen one alone is dark.
 * Every other screen keeps the filled pill this component always drew.
 */
export function UnitToggle({ inline = false }: { inline?: boolean } = {}) {
  const { unit, setUnit } = useUnit();
  if (inline) {
    return (
      <div className="flex items-center text-[12px] leading-none" role="group" aria-label="Temperature unit">
        {(["c", "f"] as const).map((u, i) => (
          <span key={u} className="flex items-center">
            {i > 0 ? (
              <span aria-hidden="true" className="px-[2px] text-[11px] text-[#94A3B8]">
                /
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => setUnit(u)}
              aria-pressed={unit === u}
              className={`relative min-h-[32px] px-[2px] tracking-[-0.01em] transition-colors after:absolute after:left-0 after:right-0 after:top-1/2 after:h-[40px] after:-translate-y-1/2 after:content-[''] ${
                unit === u ? "font-[700] text-ink" : "font-[600] text-[#64748B]"
              }`}
            >
              °{u.toUpperCase()}
            </button>
          </span>
        ))}
      </div>
    );
  }
  return (
    <div className="flex items-center rounded-full bg-[#EDF1F7] p-[2px]" role="group" aria-label="Temperature unit">
      {(["c", "f"] as const).map((u) => (
        <button
          key={u}
          type="button"
          onClick={() => setUnit(u)}
          aria-pressed={unit === u}
          className={`min-h-[36px] min-w-[34px] rounded-full px-[6px] text-[12px] font-[650] leading-none tracking-[-0.01em] transition-colors ${
            unit === u ? "bg-white text-ink shadow-[0_1px_2px_rgba(13,26,45,.12)]" : "text-[#475569]"
          }`}
        >
          °{u.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

/**
 * EN / KO switch. The destination path comes from the pathname and any query
 * (week, departure city) is carried over at click time, so this works on pages
 * that are rendered before a request — including the static about and privacy pages.
 *
 * `segmented` draws both languages as a two-part switch, which is what the wide home
 * header has room for; the plain link is unchanged everywhere else.
 */
/**
 * The other language's address for the page the reader is on.
 *
 * Most routes are the same path with the `/ko` prefix, which a swap handles. The
 * twelve monthly landings are not: English lives at `/best-time/february` and Korean
 * at `/ko/month/2`, so the same swap sent a reader to `/ko/best-time/february` (404)
 * or `/month/2` (404) — the language switch was the one broken link on an otherwise
 * finished page. Those two shapes are mapped through the same `monthPath()` the
 * month chips, the sitemap and the page's own canonical use.
 */
function twinPath(pathname: string, toKo: boolean): string {
  if (toKo) {
    // already Korean: the switch's link keeps the page where it is
    if (pathname === "/ko" || pathname.startsWith("/ko/")) return pathname;
    const m = /^\/best-time\/([a-z]+)$/.exec(pathname);
    const month = m ? monthFromSlug(m[1]) : null;
    if (month !== null) return monthPath("ko", month);
    return `/ko${pathname === "/" ? "" : pathname}`;
  }
  const m = /^\/ko\/month\/(\d{1,2})$/.exec(pathname);
  const month = m ? monthFromNumber(m[1]) : null;
  if (month !== null) return monthPath("en", month);
  return pathname.replace(/^\/ko/, "") || "/";
}

export function LangToggle({ lang, segmented = false }: { lang: Lang; segmented?: boolean }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const isKo = pathname.startsWith("/ko");
  const enPath = twinPath(pathname, false);
  const koPath = twinPath(pathname, true);

  const go = (e: React.MouseEvent, target: string, chosen: Lang) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    // remember the choice, so the IP-based Korean redirect never overrides it
    document.cookie = `ws-lang=${chosen}; path=/; max-age=31536000; samesite=lax`;
    try {
      localStorage.setItem("ws-lang", chosen);
    } catch {
      /* private mode */
    }
    const qs = window.location.search;
    router.push(qs ? `${target}${qs}` : target);
  };

  if (segmented) {
    return (
      <div
        className="flex items-center rounded-full bg-[#EDF1F7] p-[2px]"
        role="group"
        aria-label={lang === "ko" ? "언어" : "Language"}
      >
        {(["ko", "en"] as const).map((l) => {
          const on = lang === l;
          const target = l === "ko" ? koPath : enPath;
          return (
            <a
              key={l}
              href={target}
              hrefLang={l}
              aria-current={on ? "page" : undefined}
              onClick={(e) => go(e, target, l)}
              className={`relative inline-flex h-[30px] min-w-[34px] items-center justify-center rounded-full px-[8px] text-[11.5px] font-[750] leading-none tracking-[-0.01em] no-underline transition-colors after:absolute after:inset-x-0 after:top-1/2 after:h-[40px] after:-translate-y-1/2 after:content-[''] ${
                on ? "bg-white text-ink shadow-[0_1px_2px_rgba(13,26,45,.12)]" : "text-[#475569]"
              }`}
            >
              {l.toUpperCase()}
            </a>
          );
        })}
      </div>
    );
  }

  const target = isKo ? enPath : koPath;
  return (
    <a
      href={target}
      hrefLang={isKo ? "en" : "ko"}
      onClick={(e) => go(e, target, isKo ? "en" : "ko")}
      className="flex items-center gap-[3px] text-[12.5px] font-[650] tracking-[-0.01em] text-ink2"
    >
      {lang === "ko" ? "EN" : "KO"}
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="opacity-55" aria-hidden="true">
        <path d="M6 9.5l6 6 6-6" />
      </svg>
    </a>
  );
}
