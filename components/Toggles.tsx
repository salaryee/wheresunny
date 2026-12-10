"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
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
          className={`min-w-[30px] rounded-full px-0 py-[4px] text-[11.5px] font-[650] leading-none tracking-[-0.01em] transition-colors ${
            unit === u ? "bg-white text-ink shadow-[0_1px_2px_rgba(13,26,45,.12)]" : "text-[#7A8798]"
          }`}
        >
          °{u.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

export function LangToggle({ lang }: { lang: Lang }) {
  const pathname = usePathname() || "/";
  const params = useSearchParams();
  const qs = params?.toString();
  const isKo = pathname.startsWith("/ko");
  const target = isKo
    ? pathname.replace(/^\/ko/, "") || "/"
    : `/ko${pathname === "/" ? "" : pathname}`;
  const href = qs ? `${target}?${qs}` : target;
  return (
    <Link
      href={href}
      hrefLang={isKo ? "en" : "ko"}
      prefetch={false}
      className="flex items-center gap-[3px] text-[12.5px] font-[650] tracking-[-0.01em] text-ink2"
    >
      {lang === "ko" ? "EN" : "KO"}
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="opacity-55" aria-hidden="true">
        <path d="M6 9.5l6 6 6-6" />
      </svg>
    </Link>
  );
}
