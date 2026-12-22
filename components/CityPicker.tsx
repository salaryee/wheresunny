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
        <label className="flex items-center gap-2 border-b-2 border-[#0F1728] px-0 pb-[7px]">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#475569" strokeWidth="2.2" strokeLinecap="round">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4.5 4.5" />
          </svg>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={s.city.searchPlaceholder(CITY_COUNT)}
            className="w-full bg-transparent text-[16px] font-bold text-ink outline-none placeholder:font-semibold placeholder:text-[#5A6678]"
          />
        </label>
      </div>
      {!rows ? (
        <div className="py-8 text-center text-[13px] text-muted">{s.home.loading}</div>
      ) : (
        <div className="pb-2">
          {groups.map(({ reg, list }) => (
            <div key={reg} className="mb-1">
              <div className="mb-1 px-1 text-[12px] font-extrabold text-[#475569]">
                {REGION_LABEL[reg][lang]}
              </div>
              <div className="divide-y divide-[#F2F4F6]">
              {list.map((r) => (
                <button
                  key={r.slug}
                  type="button"
                  onClick={() => {
                    onPick(r.slug);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-3 px-1 py-[10px] text-left active:bg-[#F2F4F6]"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[16px] font-extrabold leading-[1.3] text-ink">
                      {lang === "ko" ? r.ko : r.en}
                    </span>
                    <span className="flex min-w-0 items-center gap-[4px]">
                      <CountryFlag cc={r.cc} className="shrink-0 text-t12 leading-none" />
                      <span className="min-w-0 truncate text-t12 font-semibold text-[#5A6678]">
                        {lang === "ko" ? r.cKo : r.cEn}
                      </span>
                    </span>
                  </span>
                </button>
              ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </Sheet>
  );
}
