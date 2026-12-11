"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { MONTHS_EN, MONTHS_KO } from "@/lib/format";
import { POPULAR, tempValue } from "@/lib/origin";
import { rainPerWeekText, v3 } from "@/lib/v3";
import { SiteHeader } from "./SiteHeader";
import { useUnit } from "./UnitProvider";
import { SearchOverlay, type CityMeta, type OutlookMap } from "./SearchOverlay";
import { OriginSheet } from "./OriginSheet";
import type { BoardPick, BoardTab } from "@/lib/region-board";
import type { Lang } from "@/lib/types";

function shortName(name: string, lang: Lang): string {
  const head = name.split(" · ")[0];
  return lang === "ko" ? head.split(" ")[0] : head;
}

/**
 * One question, no settings: where are you going? Everything that used to sit
 * under it (week toggle, "no dates yet", the CTA) is gone — a tap on a chip, a
 * search result or a region row opens that city's 52-week screen directly.
 */
export function HomeClient({
  lang,
  month,
  cityIndex,
  board,
  initialTab,
  outlooks,
  initialFrom,
  hasFrom,
}: {
  lang: Lang;
  /** next month in Korea, 0–11 */
  month: number;
  cityIndex: CityMeta[];
  board: BoardTab[];
  initialTab: string;
  outlooks: OutlookMap;
  initialFrom: string;
  hasFrom: boolean;
}) {
  const s = v3(lang);
  const router = useRouter();
  const { unit } = useUnit();
  const [originSheet, setOriginSheet] = useState(false);
  const [search, setSearch] = useState(false);
  const [from, setFrom] = useState(initialFrom);
  const [tabId, setTabId] = useState(initialTab);

  const bySlug = useMemo(() => new Map(cityIndex.map((c) => [c.slug, c])), [cityIndex]);
  const originName = bySlug.get(from) ? (lang === "ko" ? bySlug.get(from)!.ko : bySlug.get(from)!.en) : from;
  const base = lang === "ko" ? "/ko" : "";
  const monthName = lang === "ko" ? MONTHS_KO[month] : MONTHS_EN[month];
  const tab = board.find((t) => t.id === tabId) ?? board[0];

  useEffect(() => {
    if (hasFrom) return;
    try {
      const saved = localStorage.getItem("ws-from");
      if (saved && cityIndex.some((c) => c.slug === saved)) setFrom(saved);
    } catch {
      /* private mode */
    }
  }, [hasFrom, cityIndex]);

  const chooseOrigin = (slug: string) => {
    setFrom(slug);
    try {
      localStorage.setItem("ws-from", slug);
    } catch {
      /* ignore */
    }
  };

  const cityHref = (slug: string) => `${base}/city/${slug}?from=${from}`;

  const row = (pick: BoardPick, tone: "good" | "wet") => {
    const c = bySlug.get(pick.slug);
    if (!c) return null;
    return (
      <Link
        key={pick.slug}
        href={cityHref(pick.slug)}
        className="flex items-center gap-[10px] py-[10px] no-underline [&+&]:border-t [&+&]:border-line-soft"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16.5px] font-extrabold leading-[1.25] tracking-[-0.035em] text-[#0F1728]">
            {lang === "ko" ? c.ko : c.en}
          </span>
          <span className="mt-[2px] block truncate text-[12px] font-semibold leading-[1.25] tracking-[-0.01em] text-[#475569]">
            {lang === "ko" ? c.cKo : c.cEn}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block whitespace-nowrap text-[15.5px] font-bold leading-[1.2] tracking-[-0.03em] text-[#334155] tnum">
            {tempValue(pick.hi, unit)}° / {tempValue(pick.lo, unit)}°
          </span>
          <span
            className={`mt-[3px] block whitespace-nowrap text-[12px] font-semibold leading-[1.2] tracking-[-0.01em] ${
              tone === "wet" ? "text-[#35597F]" : "text-[#475569]"
            }`}
          >
            {rainPerWeekText(pick.rain, lang)}
          </span>
        </span>
        <svg className="shrink-0 text-[#8A97A8]" width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M9.5 5.5 16 12l-6.5 6.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Link>
    );
  };

  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-screen px-5 pb-[30px]">
        <SiteHeader lang={lang} />

        <section className="pt-1">
          <button
            type="button"
            onClick={() => setOriginSheet(true)}
            className="inline-flex h-[36px] items-center gap-[5px] rounded-full border border-line bg-white pl-[11px] pr-[13px] text-[14px] font-bold text-[#334155] shadow-[0_1px_2px_rgba(15,23,40,.04)]"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 21s6.5-5.7 6.5-10.4A6.5 6.5 0 0 0 5.5 10.6C5.5 15.3 12 21 12 21Z"
                stroke="#5A6678"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="10.4" r="2.3" stroke="#5A6678" strokeWidth="1.9" />
            </svg>
            {s.originChip(originName)}
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M5.5 9.5 12 16l6.5-6.5" stroke="#5A6678" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          <h1 className="mb-0 mt-4 text-[27px] font-extrabold leading-[1.18] tracking-[-0.045em] [word-break:keep-all]">{s.q}</h1>
          <p className="mb-0 mt-[7px] text-[14px] font-semibold leading-[1.45] tracking-[-0.015em] text-[#475569] [word-break:keep-all]">
            {s.tagline}
          </p>

          <button
            type="button"
            onClick={() => setSearch(true)}
            className="mt-[15px] flex h-[52px] w-full items-center gap-[9px] rounded-[15px] border border-line bg-white px-[15px] text-left shadow-[0_1px_2px_rgba(15,23,40,.04)]"
          >
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="10.8" cy="10.8" r="6.4" stroke="#64748B" strokeWidth="2" />
              <path d="M15.6 15.6 20 20" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span className="truncate text-[15px] font-medium tracking-[-0.015em] text-[#475569]">{s.search}</span>
          </button>

          <div className="no-scrollbar -mx-5 mt-[11px] flex items-center gap-[6px] overflow-x-auto px-5">
            {POPULAR[lang].map((slug) => {
              const c = bySlug.get(slug);
              if (!c) return null;
              return (
                <Link
                  key={slug}
                  href={cityHref(slug)}
                  className="flex h-[34px] shrink-0 items-center whitespace-nowrap rounded-full border border-line bg-white px-3 text-[13.5px] font-bold leading-none tracking-[-0.02em] text-[#334155] no-underline"
                >
                  {shortName(lang === "ko" ? c.ko : c.en, lang)}
                </Link>
              );
            })}
          </div>
        </section>

        {/* the whole year lives on the city screen; here is the month people are booking */}
        <section className="mt-[30px]">
          <h2 className="m-0 text-[19px] font-extrabold tracking-[-0.038em]">{s.regionTitle(monthName)}</h2>
          <p className="mb-0 mt-[5px] text-[13.5px] font-semibold tracking-[-0.015em] text-[#475569]">{s.nextMonthSub}</p>

          <div className="no-scrollbar -mx-5 mt-[13px] flex items-center gap-[6px] overflow-x-auto px-5">
            {board.map((t) => {
              const on = t.id === tab.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTabId(t.id)}
                  aria-pressed={on}
                  className={`flex h-[34px] shrink-0 items-center whitespace-nowrap rounded-full border px-3 text-[13px] font-bold leading-none tracking-[-0.02em] ${
                    on
                      ? "border-[#0F1728] bg-[#0F1728] text-white shadow-[0_2px_6px_rgba(15,23,40,.18)]"
                      : "border-line bg-white text-[#334155]"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="mt-[12px] flex flex-col gap-[10px]">
            <div className="rounded-[20px] border border-[#F4DDB4] bg-[#FFFDF8] px-4 pb-[8px] pt-[13px] shadow-[0_1px_2px_rgba(168,91,0,.05)]">
              <p className="m-0 flex items-center text-[13.5px] font-extrabold tracking-[-0.02em] text-[#8A5200]">
                <span aria-hidden="true" className="mr-[5px] text-[15px] leading-none">
                  ☀️
                </span>
                {s.goodGroup}
              </p>
              {tab.good.map((p) => row(p, "good"))}
            </div>

            <div className="rounded-[20px] border border-[#D9E5F0] bg-[#F7FAFD] px-4 pb-[8px] pt-[13px] shadow-[0_1px_2px_rgba(15,23,40,.04)]">
              <p className="m-0 flex items-center text-[13.5px] font-extrabold tracking-[-0.02em] text-[#35597F]">
                <span aria-hidden="true" className="mr-[5px] text-[15px] leading-none">
                  🌧️
                </span>
                {s.wetGroup}
              </p>
              {tab.wet.map((p) => row(p, "wet"))}
            </div>
          </div>

          <Link
            href={`${base}/destinations`}
            className="mt-3 flex h-[48px] w-full items-center justify-center rounded-[14px] border border-line bg-white text-[14px] font-bold tracking-[-0.02em] text-[#334155] no-underline"
          >
            {s.allPlaces(cityIndex.length)}
          </Link>
        </section>

        <footer className="mt-[26px] text-center text-[12px] font-semibold leading-[1.6] text-[#475569]">
          {s.foot}
          <div className="mt-1.5 flex justify-center gap-3">
            <a href={lang === "ko" ? "/ko/about" : "/about"} className="text-[#475569] no-underline underline-offset-2">
              {s.about}
            </a>
            <a href={`${lang === "ko" ? "/ko/about" : "/about"}#data`} className="text-[#475569] no-underline underline-offset-2">
              {s.data}
            </a>
            <a href={lang === "ko" ? "/ko/privacy" : "/privacy"} className="text-[#475569] no-underline underline-offset-2">
              {s.privacy}
            </a>
          </div>
        </footer>
      </div>

      <OriginSheet open={originSheet} onClose={() => setOriginSheet(false)} lang={lang} value={from} onPick={chooseOrigin} />

      <SearchOverlay
        open={search}
        onClose={() => setSearch(false)}
        lang={lang}
        cityIndex={cityIndex}
        outlooks={outlooks}
        onPick={(slug) => router.push(cityHref(slug))}
      />
    </div>
  );
}
