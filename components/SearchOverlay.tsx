"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { t } from "@/lib/i18n";
import { deltaText, tempDelta, tempValue } from "@/lib/origin";
import { rainShort } from "@/lib/rain";
import { comfortBand } from "@/lib/comfort";
import { useUnit } from "./UnitProvider";
import type { Lang, WeekRow } from "@/lib/types";

export type CityMeta = { slug: string; en: string; ko: string; cEn: string; cKo: string; lat: number; best: number };

export type SearchIntent = "week" | "best";

export function SearchOverlay({
  open,
  onClose,
  lang,
  weekLabelText,
  originSlug,
  originName,
  cityIndex,
  rows,
  intent,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  weekLabelText: string;
  originSlug: string;
  originName: string;
  cityIndex: CityMeta[];
  rows: WeekRow[] | null;
  intent: SearchIntent;
  onPick: (slug: string) => void;
}) {
  const s = t(lang);
  const { unit } = useUnit();
  const [q, setQ] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQ("");
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const id = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => {
      document.body.style.overflow = prev;
      window.clearTimeout(id);
    };
  }, [open]);

  const bySlug = useMemo(() => new Map((rows ?? []).map((r) => [r.slug, r])), [rows]);
  const originRow = bySlug.get(originSlug);

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return [];
    const hit = (c: CityMeta) =>
      c.en.toLowerCase().includes(needle) ||
      c.ko.includes(needle) ||
      c.cEn.toLowerCase().includes(needle) ||
      c.cKo.includes(needle);
    return cityIndex
      .filter(hit)
      .sort((a, b) => {
        const pa = a.en.toLowerCase().startsWith(needle) || a.ko.startsWith(needle) ? 0 : 1;
        const pb = b.en.toLowerCase().startsWith(needle) || b.ko.startsWith(needle) ? 0 : 1;
        return pa - pb || b.best - a.best;
      })
      .slice(0, 8);
  }, [q, cityIndex]);

  const popular = useMemo(
    () => cityIndex.filter((c) => ["bangkok", "osaka", "da-nang", "bali-seminyak", "jeju", "paris"].includes(c.slug)),
    [cityIndex]
  );

  if (!open) return null;

  const pick = (slug: string) => {
    onPick(slug);
    onClose();
  };

  const deltaChip = (r?: WeekRow) => {
    if (!r || !originRow) return null;
    const d = tempDelta(r.tmax, originRow.tmax, unit);
    const warm = d >= 0;
    return (
      <span
        className={`inline-flex h-[26px] min-w-[54px] items-center justify-center rounded-[8px] border px-1.5 text-[12px] font-bold tracking-[-0.02em] tnum ${
          warm ? "border-amber-line bg-amber-soft text-[#9A5C00]" : "border-[#D3E1EE] bg-[#E9F0F7] text-[#3F6C93]"
        }`}
      >
        {deltaText(d)}
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-white">
      <div className="mx-auto w-full max-w-screen px-5 pb-10">
        <div className="sticky top-0 z-10 -mx-5 bg-white px-5 pb-2">
          <div className="flex items-center gap-[10px] pb-[6px] pt-3">
            <label className="flex h-[46px] min-w-0 flex-1 items-center gap-2 rounded-[12px] border-[1.5px] border-[#D7E6FB] bg-white px-3 shadow-[0_0_0_3px_rgba(11,111,232,.08)]">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#475569" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="6.5" />
                <path d="M16 16l4.5 4.5" />
              </svg>
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && results[0]) pick(results[0].slug);
                  if (e.key === "Escape") onClose();
                }}
                placeholder={s.hero.search}
                aria-label={s.hero.search}
                className="min-w-0 flex-1 bg-transparent text-[15px] font-[650] tracking-[-0.015em] text-ink outline-none placeholder:font-[500] placeholder:text-[#475569]"
              />
              {q ? (
                <button
                  type="button"
                  onClick={() => {
                    setQ("");
                    inputRef.current?.focus();
                  }}
                  aria-label={s.search.cancel}
                  className="grid h-[22px] w-[22px] place-items-center rounded-full bg-[#E7EDF5] text-[#475569]"
                >
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              ) : null}
            </label>
            <button type="button" onClick={onClose} className="shrink-0 py-2 text-[13.5px] font-[650] tracking-[-0.012em] text-sky">
              {s.search.cancel}
            </button>
          </div>
          <div className="px-[2px] text-[12.5px] font-[600] tracking-[-0.008em] text-[#475569]">
            {intent === "best" ? (
              <span>{lang === "ko" ? "가장 맑은 2주를 찾아드려요" : "We'll find the clearest 2 weeks"}</span>
            ) : (
              <span className="tnum">
                {weekLabelText} · {originName} {lang === "ko" ? "출발" : "departure"}
              </span>
            )}
          </div>
        </div>

        {q ? (
          results.length === 0 ? (
            <p className="mt-8 text-center text-[13.5px] font-[550] text-muted">{s.search.empty}</p>
          ) : (
            <div className="mt-3 overflow-hidden rounded-[18px] border border-line bg-white shadow-card">
              {results.map((c) => {
                const r = bySlug.get(c.slug);
                const band = r ? comfortBand(r.score) : null;
                return (
                  <button
                    key={c.slug}
                    type="button"
                    onClick={() => pick(c.slug)}
                    className="flex w-full items-center gap-[10px] px-[13px] py-[13px] text-left hover:bg-[#F7F9FC] [&+&]:border-t [&+&]:border-line-soft"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px] font-[750] leading-[1.25] tracking-[-0.032em] text-ink">
                        {lang === "ko" ? c.ko : c.en}
                      </span>
                      <span className="mt-[3px] block truncate text-[12.5px] font-[600] tracking-[-0.008em] text-[#475569]">
                        {lang === "ko" ? c.cKo : c.cEn}
                        {band ? ` · ${band.emoji} ${lang === "ko" ? band.ko : band.en}` : null}
                      </span>
                    </span>
                    <span className="w-[68px] text-right">
                      {r ? (
                        <>
                          <span className="block text-[15.5px] font-[770] tracking-[-0.032em] text-ink tnum">
                            {tempValue(r.tmax, unit)}°/{tempValue(r.tmin, unit)}°
                          </span>
                          <span className="mt-[2px] block whitespace-nowrap text-[12px] font-[600] tracking-[-0.005em] text-[#475569] tnum">
                            {rainShort(r.rain, lang)}
                          </span>
                        </>
                      ) : (
                        <span className="text-[12px] text-[#475569]">…</span>
                      )}
                    </span>
                    <span className="flex w-[58px] flex-col items-end">{deltaChip(r)}</span>
                  </button>
                );
              })}
            </div>
          )
        ) : (
          <div className="mt-4">
            <div className="mb-[10px] flex items-baseline justify-between">
              <h2 className="m-0 text-[17px] font-[770] tracking-[-0.035em]">{s.search.popular}</h2>
              <span className="text-[12px] font-[600] text-[#475569]">{weekLabelText}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {popular.map((c) => {
                const r = bySlug.get(c.slug);
                return (
                  <button
                    key={c.slug}
                    type="button"
                    onClick={() => pick(c.slug)}
                    className="rounded-[14px] border border-line bg-white px-3 pb-[11px] pt-[10px] text-left shadow-[0_1px_2px_rgba(13,26,45,.04)]"
                  >
                    <span className="block text-[14px] font-[730] tracking-[-0.028em] text-ink">
                      {lang === "ko" ? c.ko : c.en}
                    </span>
                    <span className="mt-[2px] block text-[12px] font-[660] text-[#475569]">
                      {lang === "ko" ? c.cKo : c.cEn}
                    </span>
                    <span className="mt-2 flex items-baseline justify-between">
                      <span className="text-[19px] font-[780] tracking-[-0.04em] text-ink tnum">
                        {r ? `${tempValue(r.tmax, unit)}°` : "–"}
                      </span>
                      {r && originRow ? (
                        <span
                          className={`text-[12px] font-[760] tracking-[-0.015em] tnum ${
                            tempDelta(r.tmax, originRow.tmax, unit) >= 0 ? "text-[#A85B00]" : "text-[#3F6C93]"
                          }`}
                        >
                          {tempDelta(r.tmax, originRow.tmax, unit) > 0 ? "+" : ""}
                          {tempDelta(r.tmax, originRow.tmax, unit)}°
                        </span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mt-4 flex items-center gap-[9px] rounded-[14px] border border-line bg-white p-3 shadow-[0_1px_2px_rgba(13,26,45,.04)]">
              <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[8px] bg-sky-soft text-sky">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 1.8l1.9 6.6 6.6 1.9-6.6 1.9L12 18.8l-1.9-6.6L3.5 10.3l6.6-1.9z" />
                </svg>
              </span>
              <p className="m-0 text-[12.5px] font-[560] leading-[1.45] tracking-[-0.012em] text-ink2 [word-break:keep-all]">
                {s.search.tip}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
