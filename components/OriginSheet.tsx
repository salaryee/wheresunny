"use client";

import { useEffect, useMemo, useState } from "react";
import { Sheet } from "./Sheet";
import { CountryFlag } from "./CountryFlag";
import { t } from "@/lib/i18n";
import { COMMON_ORIGINS } from "@/lib/origin";
import type { Lang } from "@/lib/types";

type Row = { slug: string; en: string; ko: string; cEn: string; cKo: string; cc: string; r: string; best: number };

export function OriginSheet({
  open,
  onClose,
  lang,
  value,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  value: string;
  onPick: (slug: string, meta: { slug: string; en: string; ko: string; cEn: string; cKo: string; cc: string }) => void;
}) {
  const s = t(lang);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    if (!open || rows) return;
    let alive = true;
    fetch("/data/cities.json")
      .then((r) => r.json())
      .then((d: Row[]) => alive && setRows(d))
      .catch(() => alive && setRows([]));
    return () => {
      alive = false;
    };
  }, [open, rows]);

  useEffect(() => {
    if (open) setQ("");
  }, [open]);

  const list = useMemo(() => {
    if (!rows) return [];
    const needle = q.trim().toLowerCase();
    if (!needle) {
      return COMMON_ORIGINS[lang]
        .map((slug) => rows.find((r) => r.slug === slug))
        .filter((r): r is Row => Boolean(r));
    }
    return rows
      .filter(
        (r) =>
          r.en.toLowerCase().includes(needle) ||
          r.ko.includes(needle) ||
          r.cEn.toLowerCase().includes(needle) ||
          r.cKo.includes(needle)
      )
      .slice(0, 30);
  }, [rows, q, lang]);

  return (
    <Sheet open={open} onClose={onClose} title={s.originSheet.title} subtitle={s.originSheet.sub}>
      <div className="sticky top-0 z-10 -mx-5 mb-2 bg-white px-5 pb-2 pt-1">
        <label className="flex items-center gap-2 border-b-2 border-[#0F1728] px-0 pb-[7px]">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#475569" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4.5 4.5" />
          </svg>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={s.originSheet.search}
            aria-label={s.originSheet.search}
            className="w-full bg-transparent text-[16px] font-bold text-ink outline-none placeholder:font-semibold placeholder:text-[#5A6678]"
          />
        </label>
      </div>

      {!rows ? (
        <div className="py-8 text-center text-[13px] text-muted">{s.home.loading}</div>
      ) : (
        <div className="pb-2">
          {!q ? (
            <div className="mb-1 px-1 text-t12 font-extrabold text-[#475569]">{s.originSheet.common}</div>
          ) : list.length === 0 ? (
            <p className="py-8 text-center text-[13px] font-[550] text-muted">{s.search.empty}</p>
          ) : null}
          {list.map((r) => {
            const on = r.slug === value;
            return (
              <button
                key={r.slug}
                type="button"
                onClick={() => {
                  onPick(r.slug, { slug: r.slug, en: r.en, ko: r.ko, cEn: r.cEn, cKo: r.cKo, cc: r.cc });
                  onClose();
                }}
                className={`flex w-full items-center justify-between gap-3 border-b border-[#F2F4F6] px-1 py-[10px] text-left last:border-b-0 ${
                  on ? "rounded-chip bg-[#FFFBEB]" : "active:bg-[#F2F4F6]"
                }`}
              >
                <span className="min-w-0">
                  <span className={`block truncate text-[15px] font-extrabold leading-[1.3] ${on ? "text-[#B45309]" : "text-ink"}`}>
                    {lang === "ko" ? r.ko : r.en}
                  </span>
                  <span className="flex min-w-0 items-center gap-[4px]">
                    <CountryFlag cc={r.cc} className="shrink-0 text-t12 leading-none" />
                    <span className="min-w-0 truncate text-t12 font-semibold text-[#5A6678]">
                      {lang === "ko" ? r.cKo : r.cEn}
                    </span>
                  </span>
                </span>
                {on ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#B45309" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4.6 12.4l4.6 4.6L19.4 6.8" />
                  </svg>
                ) : null}
              </button>
            );
          })}
        </div>
      )}
    </Sheet>
  );
}
