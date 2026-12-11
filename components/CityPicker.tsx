"use client";

import { useEffect, useMemo, useState } from "react";
import { Sheet } from "./Sheet";
import { CountryFlag } from "./CountryFlag";
import { CITY_COUNT } from "@/lib/data";
import { REGIONS, REGION_LABEL } from "@/lib/data-regions";
import { t } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

type Row = { slug: string; en: string; ko: string; cEn: string; cKo: string; cc: string; r: string; best: number };

export function CityPicker({
  open,
  onClose,
  lang,
  title,
  onPick,
  exclude,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  title: string;
  onPick: (slug: string) => void;
  exclude?: string;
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

  const groups = useMemo(() => {
    if (!rows) return [];
    const needle = q.trim().toLowerCase();
    const match = (r: Row) =>
      (!exclude || r.slug !== exclude) &&
      (!needle ||
        r.en.toLowerCase().includes(needle) ||
        r.ko.includes(needle) ||
        r.cEn.toLowerCase().includes(needle) ||
        r.cKo.includes(needle));
    return REGIONS.map((reg) => ({
      reg,
      list: rows.filter((r) => r.r === reg && match(r)).sort((a, b) => b.best - a.best),
    })).filter((g) => g.list.length > 0);
  }, [rows, q, exclude]);

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="sticky top-0 z-10 -mx-5 mb-3 bg-white px-5 pb-2 pt-1">
        <label className="flex items-center gap-2 rounded-xl border border-line bg-[#F7F9FC] px-3 py-[9px]">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#8A97A8" strokeWidth="2.2" strokeLinecap="round">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4.5 4.5" />
          </svg>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={s.city.searchPlaceholder(CITY_COUNT)}
            className="w-full bg-transparent text-[14px] font-medium text-ink outline-none placeholder:text-muted"
          />
        </label>
      </div>
      {!rows ? (
        <div className="py-8 text-center text-[13px] text-muted">{s.home.loading}</div>
      ) : (
        <div className="pb-2">
          {groups.map(({ reg, list }) => (
            <div key={reg} className="mb-3">
              <div className="mb-1 px-1 text-[12px] font-bold text-muted">
                {REGION_LABEL[reg][lang]}
              </div>
              {list.map((r) => (
                <button
                  key={r.slug}
                  type="button"
                  onClick={() => {
                    onPick(r.slug);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-1 py-[9px] text-left hover:bg-[#F7F9FC]"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-[680] tracking-[-0.02em] text-ink">
                      {lang === "ko" ? r.ko : r.en}
                    </span>
                    <span className="flex min-w-0 items-center gap-[4px]">
                      <CountryFlag cc={r.cc} className="shrink-0 text-[12.5px] leading-none" />
                      <span className="min-w-0 truncate text-[12.5px] font-medium text-muted">
                        {lang === "ko" ? r.cKo : r.cEn}
                      </span>
                    </span>
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </Sheet>
  );
}
