"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { t } from "@/lib/i18n";
import { weekLabel, weekRange, weekYear } from "@/lib/format";
import { verdictSegs } from "@/lib/verdict";
import { Beads, ScoreRing, ShoulderBadge, TempPair } from "./primitives";
import { Sheet } from "./Sheet";
import { WeekSheet } from "./WeekSheet";
import { LangToggle, UnitToggle } from "./Toggles";
import { Brand } from "./Brand";
import { useUnit } from "./UnitProvider";
import type { Lang, Unit, WeekRow } from "@/lib/types";

export type CityMeta = { slug: string; en: string; ko: string; cEn: string; cKo: string; lat: number };

type TempBand = "any" | "cool" | "mild" | "warm" | "hot";
type RainBand = "any" | "1" | "2" | "3";
type SortKey = "score" | "rain" | "warm";

const TEMP_BANDS: Record<Exclude<TempBand, "any">, { lo: number; hi: number; en: string; ko: string }> = {
  cool: { lo: 10, hi: 20, en: "Cool", ko: "선선함" },
  mild: { lo: 18, hi: 26, en: "Mild", ko: "온화함" },
  warm: { lo: 24, hi: 32, en: "Warm", ko: "따뜻함" },
  hot: { lo: 28, hi: 40, en: "Hot", ko: "더움" },
};

function bandRange(band: Exclude<TempBand, "any">, unit: Unit) {
  const b = TEMP_BANDS[band];
  const f = (c: number) => (unit === "c" ? c : Math.round(c * 1.8 + 32));
  return `${f(b.lo)}–${f(b.hi)}°${unit === "c" ? "C" : "F"}`;
}

export function HomeClient({
  lang,
  year: initialYear,
  currentWeek,
  initialWeek,
  cityIndex,
  initialRows,
}: {
  lang: Lang;
  year: number;
  currentWeek: number;
  initialWeek: number;
  cityIndex: CityMeta[];
  initialRows: WeekRow[];
}) {
  const s = t(lang);
  const { unit } = useUnit();
  const [week, setWeek] = useState(initialWeek);
  // weeks behind today belong to next year, so the date range always reads forward
  const year = week === initialWeek ? initialYear : weekYear(week);
  const [rowsByWeek, setRowsByWeek] = useState<Record<number, WeekRow[]>>({ [initialWeek]: initialRows });
  const [loading, setLoading] = useState(false);
  const [temp, setTemp] = useState<TempBand>("any");
  const [rain, setRain] = useState<RainBand>("any");
  const [sort, setSort] = useState<SortKey>("score");
  const [expanded, setExpanded] = useState(false);
  const [weekSheet, setWeekSheet] = useState(false);
  const [filterSheet, setFilterSheet] = useState(false);

  const bySlug = useMemo(() => new Map(cityIndex.map((c) => [c.slug, c])), [cityIndex]);
  const rows = rowsByWeek[week];

  useEffect(() => {
    if (rowsByWeek[week]) return;
    let alive = true;
    setLoading(true);
    fetch(`/data/w${String(week).padStart(2, "0")}.json`)
      .then((r) => r.json())
      .then((raw: [string, number, number, number, number, number, string, string, [number, number, number]][]) => {
        if (!alive) return;
        const parsed: WeekRow[] = raw.map((r) => ({
          slug: r[0],
          score: r[1],
          rain: r[2],
          tmax: r[3],
          tmin: r[4],
          rh: r[5],
          beads: r[6],
          badge: r[7] as WeekRow["badge"],
          v: r[8] as [number, number, number],
        }));
        setRowsByWeek((prev) => ({ ...prev, [week]: parsed }));
        setLoading(false);
      })
      .catch(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [week, rowsByWeek]);

  const matches = useMemo(() => {
    if (!rows) return [];
    const filtered = rows.filter((r) => {
      const m = bySlug.get(r.slug);
      if (!m) return false;
      if (temp !== "any") {
        const b = TEMP_BANDS[temp];
        if (r.tmax < b.lo || r.tmax > b.hi) return false;
      }
      if (rain !== "any" && r.rain > Number(rain)) return false;
      return true;
    });
    const sorters: Record<SortKey, (a: WeekRow, b: WeekRow) => number> = {
      score: (a, b) => b.score - a.score || a.rain - b.rain,
      rain: (a, b) => a.rain - b.rain || b.score - a.score,
      warm: (a, b) => b.tmax - a.tmax || b.score - a.score,
    };
    return filtered.sort(sorters[sort]);
  }, [rows, bySlug, temp, rain, sort]);

  const shown = expanded ? matches : matches.slice(0, 14);
  const nextSort = useCallback(() => {
    setSort((cur) => (cur === "score" ? "rain" : cur === "rain" ? "warm" : "score"));
  }, []);

  const tempChip =
    temp === "any" ? s.home.tempAny : s.home.tempChip(lang === "ko" ? TEMP_BANDS[temp].ko : TEMP_BANDS[temp].en, bandRange(temp, unit));
  const rainChip = rain === "any" ? s.home.rainAnyChip : s.home.rainChip(Number(rain));
  const sortLabel = sort === "score" ? s.home.sortScore : sort === "rain" ? s.home.sortRain : s.home.sortWarm;

  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-screen px-5 pb-[26px]">
        <header className="sticky top-0 z-30 -mx-5 flex h-14 items-center justify-between gap-[10px] bg-bg/80 px-5 backdrop-blur-md">
          <Brand lang={lang} />
          <div className="flex items-center gap-[10px]">
            <UnitToggle />
            <LangToggle lang={lang} />
          </div>
        </header>

        <section className="pt-3">
          <h1 className="m-0 text-[27.5px] font-[760] leading-[1.18] tracking-[-0.038em]">
            {s.home.h1a}
            <br />
            {s.home.h1b}
          </h1>
          <p className="mb-0 mt-[9px] text-[13.5px] font-[460] tracking-[-0.005em] text-muted">{s.home.sub}</p>
        </section>

        <section className="card mt-[18px] px-4 pb-[14px] pt-[15px]">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <div className="text-[17.5px] font-[750] tracking-[-0.03em]">{weekLabel(week, lang, year)}</div>
              <span className="mt-[2px] block text-[12.5px] font-medium tracking-[-0.005em] text-muted">
                {weekRange(week, lang, year)}
              </span>
            </div>
            <button type="button" onClick={() => setWeekSheet(true)} className="whitespace-nowrap text-[12.5px] font-[650] tracking-[-0.01em] text-sky">
              {s.home.change}
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-[7px]">
            <button
              type="button"
              onClick={() => setFilterSheet(true)}
              className="inline-flex items-center gap-[5px] whitespace-nowrap rounded-[9px] bg-[#F2F6FC] py-[6px] pl-2 pr-[10px] text-[12.5px] font-[600] tracking-[-0.01em] text-[#33445C]"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#6B87A8" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M10 13.6V5.2a2 2 0 114 0v8.4a4.6 4.6 0 11-4 0z" />
                <path d="M12 8.6v6.2" />
              </svg>
              {tempChip}
            </button>
            <button
              type="button"
              onClick={() => setFilterSheet(true)}
              className="inline-flex items-center gap-[5px] whitespace-nowrap rounded-[9px] bg-[#F2F6FC] py-[6px] pl-2 pr-[10px] text-[12.5px] font-[600] tracking-[-0.01em] text-[#33445C]"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#6B87A8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3.4c3.2 3.7 5.6 6.5 5.6 9.4a5.6 5.6 0 11-11.2 0c0-2.9 2.4-5.7 5.6-9.4z" />
              </svg>
              {rainChip}
            </button>
          </div>
        </section>

        <div className="mx-0.5 mb-[11px] mt-[22px] flex items-baseline justify-between">
          <span className="text-[12.5px] font-[550] tracking-[-0.005em] text-muted">
            <b className="font-[720] text-ink">{matches.length}</b>{" "}
            {lang === "ko" ? "곳이 조건에 맞아요" : matches.length === 1 ? "destination matches" : "destinations match"}
          </span>
          <button type="button" onClick={nextSort} className="text-[11.5px] font-[600] text-muted2">
            {sortLabel}
          </button>
        </div>

        <div className="-mt-0.5 mb-[11px] flex items-center gap-[5px] px-0.5 text-[10.5px] font-[600] text-[#A07621]">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="#B4781A" aria-hidden="true">
            <path d="M12 1.8l1.9 6.6 6.6 1.9-6.6 1.9L12 18.8l-1.9-6.6L3.5 10.3l6.6-1.9z" />
          </svg>
          {s.home.legend}
        </div>

        {!rows || loading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[186px] animate-pulse rounded-card border border-line bg-white/70" />
            ))}
          </div>
        ) : matches.length === 0 ? (
          <div className="card px-4 py-8 text-center">
            <p className="m-0 text-[13.5px] font-medium leading-[1.55] text-muted">{s.home.empty}</p>
            <button
              type="button"
              onClick={() => {
                setTemp("any");
                setRain("any");
              }}
              className="mt-4 rounded-xl bg-ink px-4 py-2 text-[12.5px] font-[680] text-white"
            >
              {s.home.reset}
            </button>
          </div>
        ) : (
          <div>
            {shown.map((r) => {
              const c = bySlug.get(r.slug)!;
              const name = lang === "ko" ? c.ko : c.en;
              const country = lang === "ko" ? c.cKo : c.cEn;
              const verdict = verdictSegs(r.v, lang, year, r.rain);
              return (
                <article key={r.slug} className="card mb-3 px-4 pb-[15px] pt-4 last:mb-0">
                  <Link href={`${lang === "ko" ? "/ko" : ""}/city/${r.slug}?w=${week}`} className="block no-underline">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="m-0 text-[19.5px] font-[740] leading-[1.15] tracking-[-0.032em] text-ink">{name}</h2>
                        <div className="mt-1 text-[9.5px] font-[680] uppercase tracking-[0.13em] text-muted2">
                          {country} · {Math.abs(c.lat).toFixed(1)}°{c.lat >= 0 ? "N" : "S"}
                        </div>
                        <ShoulderBadge badge={r.badge} lang={lang} />
                      </div>
                      <div className="flex shrink-0 flex-col items-center gap-1">
                        <ScoreRing score={r.score} />
                        <div className="whitespace-nowrap text-[9px] font-[620] uppercase tracking-[0.06em] text-muted2">
                          {s.home.scoreLabel}
                        </div>
                      </div>
                    </div>

                    <div className="mt-[14px] flex items-end justify-between border-t border-line-soft pt-[13px]">
                      <div>
                        <div className="micro">{s.home.highLow}</div>
                        <div className="mt-[3px] text-[16px] font-[750] tracking-[-0.03em] text-ink">
                          <TempPair tmax={r.tmax} tmin={r.tmin} />
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="micro">{s.home.rainyDays}</div>
                        <div className="mt-[3px] text-[16px] font-[750] tracking-[-0.03em] tnum text-ink">{r.rain.toFixed(1)}</div>
                      </div>
                    </div>

                    <Beads beads={r.beads} week={week} year={year} lang={lang} />

                    <div className="mt-[11px] flex items-center gap-[5px] text-[13px] font-[620] tracking-[-0.012em] text-ink2">
                      {verdict.icon === "down" ? (
                        <svg className="shrink-0 text-good" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M6.5 6.5l11 11M17.5 10.4v7.1h-7.1" />
                        </svg>
                      ) : (
                        <svg className="shrink-0 text-good" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M4.6 12.4l4.6 4.6L19.4 6.8" />
                        </svg>
                      )}
                      <span>
                        {verdict.segs.map((seg, i) =>
                          seg.bold ? (
                            <b key={i} className="font-[750] text-good">
                              {seg.text}
                            </b>
                          ) : (
                            <span key={i}>{seg.text}</span>
                          )
                        )}
                      </span>
                    </div>
                  </Link>
                </article>
              );
            })}
          </div>
        )}

        {matches.length > 14 ? (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="mt-3 flex h-[46px] w-full items-center justify-center gap-1.5 rounded-[14px] border border-line bg-white text-[13px] font-[680] tracking-[-0.015em] text-ink2 shadow-[0_1px_2px_rgba(13,26,45,.04)]"
          >
            {expanded ? s.home.showLess : s.home.seeAll(matches.length)}
            {!expanded ? (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h13M12.5 5.5L19 12l-6.5 6.5" />
              </svg>
            ) : null}
          </button>
        ) : null}

        <section className="mt-[22px]">
          <div className="mb-1.5 flex items-center justify-between px-0.5 text-[8.5px] font-[650] uppercase tracking-[0.12em] text-[#9AA6B6]">
            <span>{s.home.ad}</span>
            <span>{s.home.whyAd}</span>
          </div>
          <div className="mx-auto grid min-h-[250px] w-[300px] place-items-center rounded-[14px] border border-line bg-[#FBFCFE] text-center">
            <div className="text-[11px] font-[550] leading-[1.6] text-[#93A1B4]">
              <b className="block text-[12.5px] font-bold tracking-[0.04em] text-[#7C8CA1]">300 × 250</b>
              Display ad — reserved height
              <br />
              so the list never jumps
            </div>
          </div>
        </section>

        <footer className="mt-[26px] text-center text-[10px] font-[500] tracking-[0.01em] text-[#9AA6B6]">
          {s.home.footer}
          <div className="mt-1.5 flex justify-center gap-[10px]">
            <a href={lang === "ko" ? "/ko/about" : "/about"} className="text-[#9AA6B6] no-underline">
              {s.home.about}
            </a>
            <a href={`${lang === "ko" ? "/ko/about" : "/about"}#data`} className="text-[#9AA6B6] no-underline">
              {s.home.data}
            </a>
            <a href={`${lang === "ko" ? "/ko/about" : "/about"}#privacy`} className="text-[#9AA6B6] no-underline">
              {s.home.privacy}
            </a>
          </div>
        </footer>
      </div>

      <WeekSheet
        open={weekSheet}
        onClose={() => setWeekSheet(false)}
        lang={lang}
        year={year}
        value={week}
        current={currentWeek}
        onPick={setWeek}
      />

      <Sheet open={filterSheet} onClose={() => setFilterSheet(false)} title={s.home.conditions} subtitle={s.home.conditionsSub}>
        <div className="pb-4">
          <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.1em] text-muted2">{s.home.tempLabel}</div>
          <div className="mb-5 grid grid-cols-2 gap-2">
            {(["any", "cool", "mild", "warm", "hot"] as TempBand[]).map((b) => {
              const on = temp === b;
              const label =
                b === "any"
                  ? s.home.tempAny
                  : s.home.tempChip(lang === "ko" ? TEMP_BANDS[b].ko : TEMP_BANDS[b].en, bandRange(b, unit));
              return (
                <button
                  key={b}
                  type="button"
                  onClick={() => setTemp(b)}
                  className={`rounded-xl border px-3 py-2.5 text-left text-[12.5px] font-[640] transition-colors ${
                    on ? "border-sky bg-[#EAF2FE] text-sky" : "border-line bg-white text-ink2"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.1em] text-muted2">{s.home.rainLabel}</div>
          <div className="mb-2 grid grid-cols-2 gap-2">
            {(["any", "1", "2", "3"] as RainBand[]).map((b) => {
              const on = rain === b;
              const label = b === "any" ? s.home.rainAnyChip : s.home.rainChip(Number(b));
              return (
                <button
                  key={b}
                  type="button"
                  onClick={() => setRain(b)}
                  className={`rounded-xl border px-3 py-2.5 text-left text-[12.5px] font-[640] transition-colors ${
                    on ? "border-sky bg-[#EAF2FE] text-sky" : "border-line bg-white text-ink2"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setFilterSheet(false)}
            className="mt-4 h-[46px] w-full rounded-xl bg-ink text-[13.5px] font-[680] text-white"
          >
            {matches.length} {lang === "ko" ? "곳 보기" : "destinations"}
          </button>
        </div>
      </Sheet>
    </div>
  );
}
