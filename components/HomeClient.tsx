"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { weekLabel, weekRangeShort, weekYear } from "@/lib/format";
import { POPULAR } from "@/lib/origin";
import { rainShort } from "@/lib/rain";
import { comfortBand } from "@/lib/comfort";
import { v3, weekName } from "@/lib/v3";
import { SiteHeader } from "./SiteHeader";
import { useUnit } from "./UnitProvider";
import { SearchOverlay, type CityMeta, type SearchIntent } from "./SearchOverlay";
import { OriginSheet } from "./OriginSheet";
import { WeekSheet } from "./WeekSheet";
import { Sheet } from "./Sheet";
import type { Lang, Unit, WeekRow } from "@/lib/types";

type TempBand = "any" | "cool" | "mild" | "warm" | "hot";
type RainBand = "any" | "1" | "2" | "3";

const TEMP_BANDS: Record<Exclude<TempBand, "any">, { lo: number; hi: number; en: string; ko: string }> = {
  cool: { lo: 10, hi: 20, en: "Cool", ko: "선선함" },
  mild: { lo: 18, hi: 26, en: "Mild", ko: "온화함" },
  warm: { lo: 24, hi: 32, en: "Warm", ko: "따뜻함" },
  hot: { lo: 28, hi: 40, en: "Hot", ko: "더위" },
};

function bandRange(band: Exclude<TempBand, "any">, unit: Unit) {
  const b = TEMP_BANDS[band];
  const f = (c: number) => (unit === "c" ? c : Math.round(c * 1.8 + 32));
  return `${f(b.lo)}–${f(b.hi)}°${unit === "c" ? "C" : "F"}`;
}

function shortName(name: string, lang: Lang): string {
  const head = name.split(" · ")[0];
  return lang === "ko" ? head.split(" ")[0] : head;
}

export function HomeClient({
  lang,
  year: initialYear,
  currentWeek,
  initialWeek,
  cityIndex,
  initialRows,
  initialFrom,
  hasFrom,
  initialScores,
}: {
  lang: Lang;
  year: number;
  currentWeek: number;
  initialWeek: number;
  cityIndex: CityMeta[];
  initialRows: WeekRow[];
  initialFrom: string;
  hasFrom: boolean;
  /** the default destination's 52 scores, so the week grid is coloured on the first tap */
  initialScores: number[] | null;
}) {
  const s = v3(lang);
  const router = useRouter();
  const { unit } = useUnit();
  const [week, setWeek] = useState(initialWeek);
  const year = week === initialWeek ? initialYear : weekYear(week);
  const [rowsByWeek, setRowsByWeek] = useState<Record<number, WeekRow[]>>({ [initialWeek]: initialRows });
  const [loading, setLoading] = useState(false);
  const [dest, setDest] = useState(POPULAR[lang][0]);
  const [unset, setUnset] = useState(false);
  const [temp, setTemp] = useState<TempBand>("any");
  const [rain, setRain] = useState<RainBand>("any");
  const [expanded, setExpanded] = useState(false);
  const [weekSheet, setWeekSheet] = useState(false);
  const [filterSheet, setFilterSheet] = useState(false);
  const [originSheet, setOriginSheet] = useState(false);
  const [search, setSearch] = useState<SearchIntent | null>(null);
  const [from, setFrom] = useState(initialFrom);
  const [destScores, setDestScores] = useState<number[] | null>(initialScores);
  const scoredFor = useRef<string | null>(POPULAR[lang][0]);

  const bySlug = useMemo(() => new Map(cityIndex.map((c) => [c.slug, c])), [cityIndex]);
  const rows = rowsByWeek[week];
  const originMeta = bySlug.get(from);
  const originName = originMeta ? (lang === "ko" ? originMeta.ko : originMeta.en) : from;
  const destMeta = bySlug.get(dest) ?? cityIndex[0];
  const destName = destMeta ? (lang === "ko" ? destMeta.ko : destMeta.en) : dest;

  const destRow = rows?.find((r) => r.slug === dest) ?? null;

  // the week grid wears the destination's own colours: fetch its year once per city
  useEffect(() => {
    if (scoredFor.current === dest) return;
    let alive = true;
    setDestScores(null);
    fetch(`/api/series/${dest}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { series?: { score?: number[] } } | null) => {
        if (!alive) return;
        scoredFor.current = dest;
        setDestScores(d?.series?.score ?? null);
      })
      .catch(() => {
        /* keep the plain grid */
      });
    return () => {
      alive = false;
    };
  }, [dest]);

  useEffect(() => {
    if (hasFrom) return;
    try {
      const saved = localStorage.getItem("ws-from");
      if (saved && cityIndex.some((c) => c.slug === saved)) setFrom(saved);
    } catch {
      /* private mode */
    }
  }, [hasFrom, cityIndex]);

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("w", String(week));
    if (from) url.searchParams.set("from", from);
    window.history.replaceState(null, "", url.toString());
  }, [week, from]);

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
    return rows
      .filter((r) => {
        const m = bySlug.get(r.slug);
        if (!m) return false;
        if (temp !== "any") {
          const b = TEMP_BANDS[temp];
          if (r.tmax < b.lo || r.tmax > b.hi) return false;
        }
        if (rain !== "any" && r.rain > Number(rain)) return false;
        return true;
      })
      .sort((a, b) => b.score - a.score || a.rain - b.rain);
  }, [rows, bySlug, temp, rain]);

  const top = matches.slice(0, 3);
  const shown = expanded ? matches : top;
  const filtering = temp !== "any" || rain !== "any";

  const tempChip =
    temp === "any"
      ? lang === "ko"
        ? "기온 전체"
        : "Any temperature"
      : `${lang === "ko" ? TEMP_BANDS[temp].ko : TEMP_BANDS[temp].en} · ${bandRange(temp, unit)}`;
  const rainChip =
    rain === "any"
      ? lang === "ko"
        ? "강수 전체"
        : "Any rain"
      : lang === "ko"
      ? `비 오는 날 ${rain}일 이하`
      : `≤${rain} rainy day${rain === "1" ? "" : "s"}`;

  const goCity = (slug: string, mode: "week" | "best") => {
    const base = lang === "ko" ? "/ko" : "";
    const q = mode === "best" ? `mode=best&from=${from}` : `w=${week}&from=${from}`;
    router.push(`${base}/city/${slug}?${q}`);
  };

  const chooseOrigin = (slug: string) => {
    setFrom(slug);
    try {
      localStorage.setItem("ws-from", slug);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-screen px-5 pb-[30px]">
        <SiteHeader lang={lang} />

        {/* one question, one button */}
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

          <h1 className="mb-0 mt-4 text-[27px] font-extrabold leading-[1.18] tracking-[-0.045em] [word-break:keep-all]">
            {s.q}
          </h1>

          <button
            type="button"
            onClick={() => setSearch(unset ? "best" : "week")}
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
              const on = slug === dest;
              return (
                <button
                  key={slug}
                  type="button"
                  onClick={() => setDest(slug)}
                  aria-pressed={on}
                  className={`flex h-[34px] shrink-0 items-center whitespace-nowrap rounded-full border px-3 text-[13.5px] font-bold leading-none tracking-[-0.02em] ${
                    on
                      ? "border-[#0F1728] bg-[#0F1728] text-white shadow-[0_2px_6px_rgba(15,23,40,.18)]"
                      : "border-line bg-white text-[#334155]"
                  }`}
                >
                  {shortName(lang === "ko" ? c.ko : c.en, lang)}
                </button>
              );
            })}
          </div>

          <h2 className="mb-0 mt-[26px] text-[19px] font-bold tracking-[-0.035em]">{s.whenQ}</h2>
          <div className="mt-[11px] flex h-[56px] gap-1 rounded-[16px] bg-[#EAEFF6] p-1">
            <button
              type="button"
              onClick={() => {
                setUnset(false);
                setWeekSheet(true);
              }}
              aria-pressed={!unset}
              className={`flex min-w-0 flex-1 items-center justify-center gap-[5px] whitespace-nowrap rounded-[12px] px-1.5 text-[14.5px] leading-none tracking-[-0.025em] ${
                unset ? "font-bold text-[#697586]" : "bg-white font-extrabold text-[#0F1728] shadow-[0_1px_3px_rgba(15,23,40,.12)]"
              }`}
            >
              {weekName(week, lang, year)}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="opacity-55">
                <path d="M5.5 9.5 12 16l6.5-6.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setUnset(true)}
              aria-pressed={unset}
              className={`flex min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-[12px] px-1.5 text-[14.5px] leading-none tracking-[-0.025em] ${
                unset ? "bg-white font-extrabold text-[#0F1728] shadow-[0_1px_3px_rgba(15,23,40,.12)]" : "font-bold text-[#697586]"
              }`}
            >
              {s.unset}
            </button>
          </div>
          <p className="mb-0 mt-[9px] px-0.5 text-[13px] font-semibold leading-[1.45] text-[#475569] [word-break:keep-all]">
            {unset
              ? lang === "ko"
                ? "가장 맑은 주간을 대신 골라드려요"
                : "We'll pick the clearest weeks for you"
              : s.weekHint(
                  weekRangeShort(week, lang, year),
                  destRow ? s.weekOutlook(destRow.rain) : lang === "ko" ? "날씨를 보는 중" : "checking the weather"
                )}
          </p>

          <button
            type="button"
            onClick={() => goCity(dest, unset ? "best" : "week")}
            className="mt-4 flex h-[56px] w-full items-center justify-center gap-[7px] rounded-[16px] bg-[linear-gradient(180deg,#F7AE43_0%,#EE9B22_100%)] text-[17px] font-extrabold tracking-[-0.03em] text-white shadow-[0_8px_20px_-10px_rgba(238,155,34,.85),inset_0_1px_0_rgba(255,255,255,.35)]"
          >
            {unset ? s.ctaBest(destName) : s.ctaWeek(destName)}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M5 12h13M12.5 5.5 19 12l-6.5 6.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </section>

        {/* the clearest places for this week */}
        <section className="mt-[30px]">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="m-0 text-[19px] font-extrabold tracking-[-0.038em]">{s.listH(weekName(week, lang, year))}</h2>
          </div>
          <p className="mb-0 mt-[5px] text-[13.5px] font-semibold tracking-[-0.015em] text-[#475569]">{s.listSub}</p>

          {expanded ? (
            <div className="mt-3 flex flex-wrap items-center gap-[6px]">
              <button
                type="button"
                onClick={() => setFilterSheet(true)}
                className="inline-flex h-[32px] items-center gap-[5px] whitespace-nowrap rounded-[9px] bg-[#EEF2F8] px-2.5 text-[12.5px] font-semibold text-[#334155]"
              >
                {tempChip}
              </button>
              <button
                type="button"
                onClick={() => setFilterSheet(true)}
                className="inline-flex h-[32px] items-center gap-[5px] whitespace-nowrap rounded-[9px] bg-[#EEF2F8] px-2.5 text-[12.5px] font-semibold text-[#334155]"
              >
                {rainChip}
              </button>
              <span className="ml-auto text-[12.5px] font-semibold text-[#475569]">
                {filtering ? s.countSub(matches.length) : s.countSub(matches.length)}
              </span>
            </div>
          ) : null}

          {!rows || loading ? (
            <div className="mt-3 space-y-[9px]" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-[74px] animate-pulse rounded-[18px] border border-line bg-white/70" />
              ))}
            </div>
          ) : matches.length === 0 ? (
            <div className="mt-3 rounded-[18px] border border-line bg-white px-4 py-8 text-center">
              <p className="m-0 text-[13.5px] font-medium leading-[1.55] text-[#475569]">
                {lang === "ko"
                  ? "이번 주에 그만큼 건조하고 따뜻한 곳이 없어요. 조건을 조금 풀어볼까요?"
                  : "No place is that dry and that warm this week. Loosen a filter?"}
              </p>
              <button
                type="button"
                onClick={() => {
                  setTemp("any");
                  setRain("any");
                }}
                className="mt-4 rounded-xl bg-[#0F1728] px-4 py-2.5 text-[12.5px] font-bold text-white"
              >
                {lang === "ko" ? "조건 초기화" : "Reset filters"}
              </button>
            </div>
          ) : (
            <div className="mt-3 flex flex-col gap-[9px]">
              {shown.map((r, i) => {
                const c = bySlug.get(r.slug)!;
                const name = lang === "ko" ? c.ko : c.en;
                const country = lang === "ko" ? c.cKo : c.cEn;
                const band = comfortBand(r.score);
                return (
                  <Link
                    key={r.slug}
                    href={`${lang === "ko" ? "/ko" : ""}/city/${r.slug}?w=${week}&from=${from}`}
                    className="flex items-center gap-[13px] rounded-[18px] border border-line bg-white px-4 py-[15px] no-underline shadow-[0_1px_2px_rgba(15,23,40,.04)]"
                  >
                    <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[9px] bg-[#F0F3F8] text-[13px] font-extrabold leading-none text-[#5A6678]">
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[18px] font-extrabold leading-[1.2] tracking-[-0.035em] text-[#0F1728]">
                        {name}
                      </span>
                      <span className="mt-[3px] block truncate text-[13.5px] font-semibold leading-[1.3] tracking-[-0.015em] text-[#475569]">
                        {band.emoji} {lang === "ko" ? band.ko : band.en} · {country}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block whitespace-nowrap text-[16px] font-bold leading-[1.2] tracking-[-0.03em] text-[#334155]">
                        {Math.round(r.tmax)}° / {Math.round(r.tmin)}°
                      </span>
                      <span className="mt-[3px] block text-[12.5px] font-semibold leading-[1.2] tracking-[-0.01em] text-[#475569]">
                        {s.dayNight}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          )}

          {matches.length > 3 ? (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="mt-[11px] flex h-[48px] w-full items-center justify-center rounded-[14px] border border-line bg-white text-[14.5px] font-bold tracking-[-0.02em] text-[#334155]"
            >
              {expanded ? s.showLess : s.seeAll(cityIndex.length)}
            </button>
          ) : null}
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

      <WeekSheet
        open={weekSheet}
        onClose={() => setWeekSheet(false)}
        lang={lang}
        year={year}
        value={week}
        current={currentWeek}
        scores={destScores}
        onPick={(w) => {
          setWeek(w);
          setUnset(false);
        }}
      />

      <OriginSheet open={originSheet} onClose={() => setOriginSheet(false)} lang={lang} value={from} onPick={chooseOrigin} />

      <SearchOverlay
        open={search !== null}
        onClose={() => setSearch(null)}
        lang={lang}
        weekLabelText={weekName(week, lang, year)}
        originSlug={from}
        originName={originName}
        cityIndex={cityIndex}
        rows={rows ?? null}
        intent={search ?? "week"}
        onPick={(slug) => goCity(slug, search ?? "week")}
      />

      <Sheet
        open={filterSheet}
        onClose={() => setFilterSheet(false)}
        title={lang === "ko" ? "여행 조건" : "Trip conditions"}
        subtitle={lang === "ko" ? "어떤 날씨면 좋을까요?" : "What weather would work for you?"}
      >
        <div className="pb-4">
          <div className="mb-2 text-[12px] font-bold text-[#475569]">{lang === "ko" ? "기온" : "Temperature"}</div>
          <div className="mb-5 grid grid-cols-2 gap-2">
            {(["any", "cool", "mild", "warm", "hot"] as TempBand[]).map((b) => {
              const on = temp === b;
              const label =
                b === "any"
                  ? lang === "ko"
                    ? "기온 전체"
                    : "Any temperature"
                  : `${lang === "ko" ? TEMP_BANDS[b].ko : TEMP_BANDS[b].en} · ${bandRange(b, unit)}`;
              return (
                <button
                  key={b}
                  type="button"
                  onClick={() => setTemp(b)}
                  className={`rounded-xl border px-3 py-3 text-left text-[13px] font-semibold ${
                    on ? "border-sky bg-[#EAF2FE] text-sky" : "border-line bg-white text-[#334155]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="mb-2 text-[12px] font-bold text-[#475569]">{lang === "ko" ? "강수" : "Rain"}</div>
          <div className="mb-2 grid grid-cols-2 gap-2">
            {(["any", "1", "2", "3"] as RainBand[]).map((b) => {
              const on = rain === b;
              const label =
                b === "any"
                  ? lang === "ko"
                    ? "강수 전체"
                    : "Any rain"
                  : lang === "ko"
                  ? `비 오는 날 ${b}일 이하`
                  : `≤${b} rainy day${b === "1" ? "" : "s"}`;
              return (
                <button
                  key={b}
                  type="button"
                  onClick={() => setRain(b)}
                  className={`rounded-xl border px-3 py-3 text-left text-[13px] font-semibold ${
                    on ? "border-sky bg-[#EAF2FE] text-sky" : "border-line bg-white text-[#334155]"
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
            className="mt-4 h-[48px] w-full rounded-xl bg-[#0F1728] text-[14px] font-bold text-white"
          >
            {lang === "ko" ? `${matches.length}곳 보기` : `See ${matches.length} places`}
          </button>
        </div>
      </Sheet>
    </div>
  );
}
