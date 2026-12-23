"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { rememberLang, twinPath } from "@/lib/lang-path";
import type { Lang, Unit } from "@/lib/types";
import { Sheet } from "./Sheet";
import { useUnit } from "./UnitProvider";

/**
 * The one place for language and temperature unit — a single quiet row at the foot
 * of every page (toss-flat v2, 2026-12-22).
 *
 * Global sites (Airbnb, Stripe) keep the top bar for the two things every reader
 * uses — the brand and search — and put the once-a-trip preferences at the very
 * bottom: a thin stroke globe, then `한국어 · °C` (KO) / `English · °C` (EN). Tapping
 * the row opens the same Toss bottom sheet the rest of the site uses:
 *
 *   언어   [ 한국어 ]  [ English ]        switches /ko/... ↔ /... with the path and
 *   ────────────────────────────          the query (`?w=`, `?from=`) kept intact
 *   온도   [ °C ]  [ °F ]                 flips the unit in place, sheet stays open
 *
 * Pure white panel, #F2F4F6 dividers, a gold-tint active cell with a check — no grey
 * tracks and no black pills.
 */

const COPY: Record<
  Lang,
  {
    langLabel: string;
    langKo: string;
    langEn: string;
    unitLabel: string;
    title: string;
    sub: string;
    rowAria: (langLabel: string, unit: string) => string;
  }
> = {
  ko: {
    langLabel: "언어",
    langKo: "한국어",
    langEn: "English",
    unitLabel: "온도",
    title: "언어 · 온도 단위",
    sub: "화면 언어와 온도 단위를 바꿔요",
    rowAria: (langLabel, unit) => `언어와 온도 단위 바꾸기 (${langLabel} · ${unit})`,
  },
  en: {
    langLabel: "Language",
    langKo: "한국어",
    langEn: "English",
    unitLabel: "Temperature",
    title: "Language & units",
    sub: "Choose your language and temperature unit",
    rowAria: (langLabel, unit) => `Change language and temperature unit (${langLabel} · ${unit})`,
  },
};

function GlobeIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0 text-[#64748B]"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M4.6 12.4l4.6 4.6L19.4 6.8" />
    </svg>
  );
}

/** an option cell: gold-tint active with a check, quiet #F2F4F6 when off */
function optionClass(on: boolean) {
  return `inline-flex h-[46px] items-center justify-center gap-[4px] rounded-control border text-t14 font-extrabold leading-none no-underline transition-colors ${
    on
      ? "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
      : "border-transparent bg-[#F2F4F6] text-[#475569] hover:text-[#0F1728]"
  }`;
}

export function FooterSettings({ lang }: { lang: Lang }) {
  const c = COPY[lang];
  const { unit, setUnit } = useUnit();
  const [open, setOpen] = useState(false);
  const pathname = usePathname() || "/";
  const router = useRouter();
  const isKo = pathname === "/ko" || pathname.startsWith("/ko/");
  const koPath = twinPath(pathname, true);
  const enPath = twinPath(pathname, false);

  const langLabel = isKo ? c.langKo : c.langEn;
  const unitLabel = `°${unit.toUpperCase()}`;

  const pickLang = (e: React.MouseEvent, target: string, chosen: Lang) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    rememberLang(chosen);
    setOpen(false);
    const qs = window.location.search;
    router.push(qs ? `${target}${qs}` : target);
  };

  const pickUnit = (u: Unit) => setUnit(u);

  return (
    <>
      <button
        type="button"
        data-footer-settings
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={c.rowAria(langLabel, unitLabel)}
        onClick={() => setOpen(true)}
        className="inline-flex h-[40px] items-center gap-[5px] rounded-chip px-[8px] text-t12 font-bold leading-none text-[#4E5968] transition-colors hover:text-[#333D4B] active:bg-[#E5E8EB]"
      >
        <GlobeIcon />
        <span className="whitespace-nowrap">{langLabel}</span>
        <span aria-hidden="true" className="text-[#64748B]">
          ·
        </span>
        <span className="whitespace-nowrap tnum">{unitLabel}</span>
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title={c.title} subtitle={c.sub}>
        <div className="pb-[2px] text-left">
          <p className="m-0 px-[2px] text-t12 font-extrabold leading-none text-[#475569]">{c.langLabel}</p>
          <div role="group" aria-label={c.langLabel} className="mt-[7px] grid grid-cols-2 gap-[6px]">
            <a
              href={koPath}
              hrefLang="ko"
              aria-current={isKo ? "page" : undefined}
              onClick={(e) => pickLang(e, koPath, "ko")}
              className={optionClass(isKo)}
            >
              {isKo ? <CheckIcon /> : null}
              {c.langKo}
            </a>
            <a
              href={enPath}
              hrefLang="en"
              aria-current={!isKo ? "page" : undefined}
              onClick={(e) => pickLang(e, enPath, "en")}
              className={optionClass(!isKo)}
            >
              {!isKo ? <CheckIcon /> : null}
              {c.langEn}
            </a>
          </div>
        </div>

        <div className="mt-[16px] border-t border-[#F2F4F6] pt-[14px] text-left">
          <p className="m-0 px-[2px] text-t12 font-extrabold leading-none text-[#475569]">{c.unitLabel}</p>
          <div role="group" aria-label={c.unitLabel} className="mt-[7px] grid grid-cols-2 gap-[6px]">
            {(["c", "f"] as const).map((u) => {
              const on = unit === u;
              return (
                <button
                  key={u}
                  type="button"
                  data-unit={u}
                  aria-pressed={on}
                  onClick={() => pickUnit(u)}
                  className={optionClass(on)}
                >
                  {on ? <CheckIcon /> : null}
                  °{u.toUpperCase()}
                </button>
              );
            })}
          </div>
        </div>
      </Sheet>
    </>
  );
}
