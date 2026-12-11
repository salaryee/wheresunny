"use client";

import { usePathname, useRouter } from "next/navigation";
import { useUnit } from "./UnitProvider";
import type { Lang } from "@/lib/types";

export function UnitToggle() {
  const { unit, setUnit } = useUnit();
  return (
    <div className="flex items-center rounded-full bg-[#EDF1F7] p-[2px]" role="group" aria-label="Temperature unit">
      {(["c", "f"] as const).map((u) => (
        <button
          key={u}
          type="button"
          onClick={() => setUnit(u)}
          aria-pressed={unit === u}
          className={`min-w-[30px] rounded-full px-0 py-[4px] text-[12px] font-[650] leading-none tracking-[-0.01em] transition-colors ${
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
 */
export function LangToggle({ lang }: { lang: Lang }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const isKo = pathname.startsWith("/ko");
  const target = isKo ? pathname.replace(/^\/ko/, "") || "/" : `/ko${pathname === "/" ? "" : pathname}`;

  return (
    <a
      href={target}
      hrefLang={isKo ? "en" : "ko"}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        // remember the choice, so the IP-based Korean redirect never overrides it
        const chosen = isKo ? "en" : "ko";
        document.cookie = `ws-lang=${chosen}; path=/; max-age=31536000; samesite=lax`;
        try {
          localStorage.setItem("ws-lang", chosen);
        } catch {
          /* private mode */
        }
        const qs = window.location.search;
        router.push(qs ? `${target}${qs}` : target);
      }}
      className="flex items-center gap-[3px] text-[12.5px] font-[650] tracking-[-0.01em] text-ink2"
    >
      {lang === "ko" ? "EN" : "KO"}
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="opacity-55" aria-hidden="true">
        <path d="M6 9.5l6 6 6-6" />
      </svg>
    </a>
  );
}
