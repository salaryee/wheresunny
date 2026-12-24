"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { monthIndex, toUnit, weekYear } from "@/lib/format";
import { monthRanking } from "@/lib/month-rank";
import { bestPlan } from "@/lib/best";
import { timingOf } from "@/lib/timing";
import { placeOf } from "@/lib/labels";
import { inRun, rainValue } from "@/lib/city-week";
import { cityCopy } from "@/lib/city-copy";
import { runLabel, TIMING_YEAR } from "@/lib/timing-words";
import { WeekChart } from "./WeekChart";
import { WeekPanel } from "./WeekPanel";
import { WeekShiftCard } from "./WeekShiftCard";
import { WeekAltCard } from "./WeekAltCard";
import { weekIsRainy, type WeekAltTable } from "@/lib/week-alts";
import { MonthSummary } from "./MonthSummary";
import { WeatherGlyph } from "./WeatherGlyph";
import { useGeo, useHolidayFile } from "./useHolidays";
import { countryEn, countryKo, holidayWeeksOfYear } from "@/lib/holidays";
import { OriginSheet } from "./OriginSheet";
import { CityPicker } from "./CityPicker";
import { HomeSearchOverlay } from "./HomeSearchOverlay";
import { homeCopy } from "@/lib/home-copy";
import type { CityIndexEntry } from "@/lib/home-types";
import { trackCityView } from "@/lib/view-track";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { CityGuide } from "./CityGuide";
import { CityCrossLinks } from "./CityCrossLinks";
import { SectionDivider } from "./SectionDivider";
import type { CityCrossLinks as CrossLinks } from "@/lib/cross-links";
import { CountryFlag } from "./CountryFlag";
import { useUnit } from "./UnitProvider";
import { useMounted } from "./use-mounted";
import { readFromParam } from "./visit";
import { trackGaEvent } from "@/lib/ga";
import type { City, CityMetaLite, Lang, Series } from "@/lib/types";
import { cityConclusion } from "@/lib/conclusion";

type OriginState = { meta: CityMetaLite; series: Series };

/**
 * One city screen — toss-flat, v2 4-target (2026-12-23).
 *
 * Same data and the same 52 weekly cells as before, in one white column (#FFFFFF,
 * max 680 px) where a 10 px #F2F4F6 band alone separates the sections. For the
 * reader who has a destination (with or without a week), the top is ONE block —
 * the 3-second answer, the selected week, and its ±1–2 week shift rows — so a tap
 * on a shift row changes the numbers directly above without leaving the block:
 *
 *   1. header bar — brand · 🔍 and the city row under it: back · flag + city name
 *      (26 px) · compare icon; KO/EN · °C/°F live in the footer
 *   2. 3초 결론 — 3 px #F59E0B left bar, heavy ink sentence, two plain figures,
 *      comparisons as a quiet line of text links
 *   3. 선택한 주간 — flat panel (stats, departure comparison, outfit) and
 *      directly under it `1~2주 옮기면 달라지는 것` (±1–2 week rows, current on #F2F4F6).
 *      v8 (2026-12-23): only when the selected week is a rainy week (비 ≥ 3.0일 or grade
 *      🌧️) a compact `같은 주에 비 덜 오는 비슷한 도시 2곳` card sits directly under it
 *      (components/WeekAltCard); a clear or ordinary week keeps this screen exactly as v4.
 *   4. 언제 가면 좋을까요? — timing underline tabs (가장 맑은 주간 | 맑고 한산한 주간 |
 *      비 잦은 우기) over the 52-week chart / monthly summary tabs
 *   5. popular comparisons (CityCrossLinks)
 *   6. deep body (key numbers, guides, dates) — same SSR DOM, folded in a closed
 *      <details> `자세한 기후 데이터 보기` so a reader scrolls past less
 *   7. full-bleed #F2F4F6 footer
 *
 * Every black pill and every nested bordered card is gone; every interactive value
 * (week, departure, unit) still works exactly as before.
 */
export function CityClient({
  city,
  lang,
  initialWeek,
  initialMonth,
  initialMode,
  origin,
  originSeries,
  crossLinks,
  deep,
  cityIndex,
  weekAlts,
}: {
  city: City;
  lang: Lang;
  initialWeek: number;
  /** v10: 0–11 — the month the guide opens on (mode A: the month chosen; mode B: the best month) */
  initialMonth: number;
  /** v10: "month" = 목적지+월 진입(모드 A) · "year" = 목적지만 진입(모드 B) */
  initialMode: "month" | "year";
  origin: CityMetaLite;
  originSeries: Series;
  /** the three comparisons and the region's sunny neighbours, built on the server */
  crossLinks?: CrossLinks;
  /** Phase 2 SSR deep body for Tier 1 cities (key numbers, guides, data dates) */
  deep?: React.ReactNode;
  /** every city, for the search overlay behind the header's 🔍 */
  cityIndex: CityIndexEntry[];
  /** wet-week alternatives per week (v8) — rows only where the city's week is rainy */
  weekAlts: WeekAltTable;
}) {
  const s = cityCopy(lang);
  const { unit } = useUnit();
  const mounted = useMounted();
  const router = useRouter();
  const base = lang === "ko" ? "/ko" : "";

  const [week, setWeek] = useState(initialWeek);
  /** v10 city guide — the month and entry mode the top ranking board shows */
  const [month, setMonth] = useState(initialMonth);
  const [mode, setMode] = useState<"month" | "year">(initialMode);
  const [picker, setPicker] = useState(false);
  const [originSheet, setOriginSheet] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [originState, setOriginState] = useState<OriginState>({ meta: origin, series: originSeries });
  /** the departure this screen settled on itself — a later server render must not undo it */
  const localOrigin = useRef(false);
  /** the departure a link named (`?from=`), read from the address bar after mount */
  const urlFrom = useRef<string | null>(null);
  // the reader's own public holidays are the departure city's country's — what `?from=`
  // names, which is also how the IP default arrives. The destination's holiday file is
  // loaded for the ±2-week badges only; 15 destination countries have no file and
  // simply show no local badge (nothing is estimated for them).
  const geo = useGeo();
  const originCode = originState.meta.cc ?? null;
  const originHoliday = useHolidayFile(originCode);
  const destHoliday = useHolidayFile(city.cc);
  const holidayFile = originHoliday;
  const holidayLabel = originCode ? (lang === "ko" ? `${countryKo(originCode)} 공휴일` : `${countryEn(originCode)} holidays`) : "";

  const year = weekYear(week);
  const plan = useMemo(() => bestPlan(city), [city]);
  const timing = useMemo(() => timingOf(city), [city]);
  // v8: only a rainy week (비 ≥ 3.0일 or grade 🌧️) offers the same-week alternatives;
  // the reader's current departure city is never offered as a destination
  const weekCell = city.weeks[week - 1];
  const altRows = weekCell && weekIsRainy(weekCell)
    ? (weekAlts[week - 1] ?? []).filter((a) => a.slug !== originState.meta.slug)
    : [];
  const place = placeOf(city, lang);
  const originName = lang === "ko" ? originState.meta.ko : originState.meta.en;
  // the 3-second answer's run — used only to drop the duplicate numbers in TimingTabs
  const conclusion = useMemo(() => cityConclusion(city, lang), [city, lang]);

  useEffect(() => {
    setWeek(initialWeek);
  }, [initialWeek]);

  useEffect(() => {
    setMonth(initialMonth);
    setMode(initialMode);
  }, [initialMonth, initialMode]);

  // v10 모드 A — `/ko/city/{slug}?m=2`: the overview page stays static (the CDN keeps
  // one copy per city), and the month in the address bar is applied here on mount.
  useEffect(() => {
    try {
      const raw = new URLSearchParams(window.location.search).get("m");
      if (!raw || !/^(1[0-2]|[1-9])$/.test(raw)) return;
      const m = Number(raw) - 1;
      const row = monthRanking(city).find((r) => r.m === m);
      if (!row) return;
      setMonth(m);
      setMode("month");
      setWeek(row.week);
    } catch {
      /* private mode */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city.slug]);

  // every route into a city lands here, so one look at the screen is one view
  useEffect(() => {
    trackCityView(city.slug);
  }, [city.slug]);

  useEffect(() => {
    // the screen already chose a departure (from the reader's IP or a tap); keep it
    if (localOrigin.current) return;
    setOriginState({ meta: origin, series: originSeries });
  }, [origin, originSeries]);

  // `?from=` in the address bar first (a board row or the ticker named it), otherwise
  // the IP city from /api/geo. Nothing is stored: a tap travels in the links.
  useEffect(() => {
    try {
      localStorage.removeItem("ws-from");
    } catch {
      /* private mode */
    }
  }, []);

  useEffect(() => {
    if (urlFrom.current === null) {
      const named = readFromParam();
      if (named) urlFrom.current = named;
    }
    if (localOrigin.current) return;
    const slug = urlFrom.current ?? geo?.slug;
    if (!slug || slug === originState.meta.slug) return;
    let live = true;
    fetch(`/api/series/${slug}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ slug: string; en: string; ko: string; cEn: string; cKo: string; cc: string; series: Series }>) : null))
      .then((d) => {
        if (!live || !d || !d.series) return;
        localOrigin.current = true;
        setOriginState({
          meta: { slug: d.slug, en: d.en, ko: d.ko, cEn: d.cEn, cKo: d.cKo, cc: d.cc },
          series: d.series,
        });
      })
      .catch(() => {
        /* an unreachable series leaves the server's default in place */
      });
    return () => {
      live = false;
    };
  }, [geo, originState.meta.slug]);

  /**
   * A week change stays on this screen: no reload, no server render, and the address
   * bar keeps naming the week (so a copied URL opens the same one). `/w/20` links
   * collapse back to `?w=20`, which middleware rewrites to the cached week page.
   */
  const changeWeek = (
    w: number,
    source?: "timing_card" | "shift_row" | "week_rank",
    extra?: Record<string, string | number>
  ) => {
    if (w === week) return;
    if (source === "timing_card") {
      trackGaEvent("timing_card_click", { city: city.slug, week_from: week, week_to: w, lang, ...extra });
    } else if (source === "shift_row") {
      trackGaEvent("week_shift_click", { city: city.slug, week_from: week, week_to: w, lang, ...extra });
    } else if (source === "week_rank") {
      trackGaEvent("city_week_rank_click", { city: city.slug, month: month + 1, week_to: w, lang, ...extra });
    }
    setWeek(w);
    // v10: the guide's month follows the week (a shift row can cross a month edge)
    setMonth(monthIndex(w, TIMING_YEAR));
    setMode("month");
    try {
      const url = new URL(window.location.href);
      url.pathname = url.pathname.replace(/\/(w|m)\/[^/]+\/?$/, "") || url.pathname;
      url.searchParams.delete("m");
      url.searchParams.set("w", String(w));
      window.history.replaceState(null, "", url.toString());
    } catch {
      /* an address bar the browser will not let us edit keeps the old URL */
    }
  };

  /**
   * v10: pick a month from the 12-month ranking — the summary and the week ranking
   * above the week panel switch at once, and the panel below opens on the month's
   * clearest week. The address bar keeps `?m={month}` (middleware rewrites it to the
   * cached `/m/{month}` page on reload).
   */
  const pickMonth = (m: number, clearestWeek: number) => {
    if (m === month && mode === "month") return;
    trackGaEvent("city_month_click", { city: city.slug, month_from: month + 1, month_to: m + 1, lang });
    setMonth(m);
    setMode("month");
    setWeek(clearestWeek);
    try {
      const url = new URL(window.location.href);
      url.pathname = url.pathname.replace(/\/(w|m)\/[^/]+\/?$/, "") || url.pathname;
      url.searchParams.delete("w");
      url.searchParams.set("m", String(m + 1));
      window.history.replaceState(null, "", url.toString());
    } catch {
      /* private mode */
    }
  };

  const pickOrigin = async (slug: string, meta: CityMetaLite) => {
    trackGaEvent("origin_change", { city: city.slug, from: originState.meta.slug, to: slug, lang });
    localOrigin.current = true;
    const put = (next: OriginState) => {
      setOriginState(next);
      try {
        const url = new URL(window.location.href);
        url.searchParams.set("from", slug);
        window.history.replaceState(null, "", url.toString());
      } catch {
        /* private mode */
      }
    };
    try {
      const res = await fetch(`/api/series/${slug}`);
      if (!res.ok) throw new Error("series");
      const data = (await res.json()) as { series: Series };
      put({ meta, series: data.series });
    } catch {
      // the series did not arrive: keep the numbers already on screen, and let the
      // address bar carry the choice so the next visit asks again
      localOrigin.current = false;
      try {
        const url = new URL(window.location.href);
        url.searchParams.set("from", slug);
        window.history.replaceState(null, "", url.toString());
      } catch {
        /* private mode */
      }
    }
  };

  return (
    <div className="home-bg min-h-screen">
      <div className="mx-auto w-full max-w-[680px] px-4 pb-8 sm:px-6">
        <SiteHeader lang={lang} wide onSearch={() => setSearchOpen(true)} />

        <div className="mt-[4px]">
          {/* ------------------------------------------------------------ 1. the city */}
          <div className="flex items-center gap-[2px]">
            <Link
              href={base || "/"}
              aria-label={lang === "ko" ? "뒤로" : "Back"}
              className="-ml-[10px] grid h-[44px] w-[40px] shrink-0 place-items-center text-[#0F1728]"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M14.5 5.5 8 12l6.5 6.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>

            <h1 className="m-0 flex min-w-0 flex-1 items-center gap-[6px] text-hero font-extrabold leading-none tracking-[-0.04em] text-[#0F1728]">
              <CountryFlag cc={city.cc} className="shrink-0 text-t22 leading-none" />
              <span className="min-w-0 truncate [word-break:keep-all]">{place.name}</span>
              {place.country ? (
                <span className="hidden shrink-0 text-t14 font-bold leading-none text-[#64748B] sm:inline">· {place.country}</span>
              ) : null}
            </h1>

            <div className="flex shrink-0 items-center gap-[2px]">
              <button
                type="button"
                onClick={() => {
                  trackGaEvent("compare_click", { city: city.slug, target: "picker", week, lang, source: "header_compare" });
                  setPicker(true);
                }}
                aria-label={s.compareAria}
                className="grid h-[40px] w-[40px] shrink-0 place-items-center text-[#334155]"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M4 8h11M4 8l3.2-3.2M4 8l3.2 3.2M20 16H9M20 16l-3.2-3.2M20 16l-3.2 3.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
          </div>

          {/* 2. v10 city guide — one block for both entry modes:
              mode A (destination + month) / mode B (destination only):
              the one-line answer + 12-month ranking + the chosen month's week ranking */}
          <CityGuide
            city={city}
            lang={lang}
            unit={unit}
            month={month}
            mode={mode}
            week={week}
            onPickMonth={pickMonth}
            onPickWeek={(w) => changeWeek(w, "week_rank")}
          />
        </div>

        <SectionDivider className="mt-[16px]" />

        {/* 3. the selected week, then its ±1–2 week shift rows directly under it — one block.
            A tap on a shift row only changes `week`, so the panel right above re-renders
            with the new numbers in place: no reload, no scroll, the address-bar week follows. */}
        <WeekPanel
          city={city}
          lang={lang}
          week={week}
          year={year}
          unit={unit}
          originName={originName}
          originSeries={originState.series}
          holidayFile={holidayFile}
          holidayCountry={originCode}
          texts={s}
          onOriginClick={() => setOriginSheet(true)}
        />

        <WeekShiftCard
          city={city}
          week={week}
          year={year}
          lang={lang}
          unit={unit}
          texts={s}
          originHoliday={originHoliday}
          originCode={originCode}
          destHoliday={destHoliday}
          destCode={city.cc}
          onPick={(w, off) => changeWeek(w, "shift_row", { offset: off })}
        />

        {altRows.length > 0 && weekCell ? (
          <WeekAltCard
            lang={lang}
            unit={unit}
            week={week}
            year={year}
            citySlug={city.slug}
            from={originState.meta.slug}
            mounted={mounted}
            base={base}
            rain={weekCell.rain}
            alts={altRows}
            texts={s}
          />
        ) : null}

        <SectionDivider className="mt-[16px]" />

        {/* 4–5. when to go — the three timings (underline tabs that pick that run's first
            week), then the 52-week chart / monthly summary tabs right under them */}
        <div data-section="when">
          <TimingTabs
            lang={lang}
            week={week}
            unit={unit}
            timing={timing}
            plan={plan}
            texts={s}
            dedupeMetrics={conclusion.kind === "seasonal"}
            onPick={(w, key) => changeWeek(w, "timing_card", { card: key })}
          />

          <ChartTabs
            city={city}
            lang={lang}
            week={week}
            year={year}
            unit={unit}
            texts={s}
            onPick={(w) => changeWeek(w)}
            onCommit={(w, via, fromWeek) =>
              trackGaEvent("week_chart_click", { city: city.slug, week_from: fromWeek, week_to: w, lang, via })
            }
            holidayWeeks={holidayWeeksOfYear(holidayFile, year)}
            holidayLabel={holidayLabel}
            months={
              <MonthSummary city={city} lang={lang} unit={unit} week={week} year={year} texts={s} compact />
            }
          />
        </div>

        <SectionDivider className="mt-[16px]" />

        {crossLinks ? (
          <div className="pt-[2px]">
            <CityCrossLinks
              links={crossLinks}
              city={{ slug: city.slug, en: city.en, ko: city.ko }}
              lang={lang}
              week={week}
              year={year}
            />
          </div>
        ) : null}

        {deep ? (
          <>
            <SectionDivider className="mt-[16px]" />
            {/* the Phase 2 deep body stays in the server HTML exactly as before (SEO and
                AdSense crawl it) but is folded away, closed by default, for a reader who
                came for the week */}
            <details data-deep-details className="group/deep pt-[2px]">
              <summary
                data-deep-summary
                className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-2 py-[14px] text-t16 font-extrabold leading-[1.35] text-[#0F1728] [word-break:keep-all] [&::-webkit-details-marker]:hidden"
              >
                <span className="min-w-0">{lang === "ko" ? "자세한 기후 데이터 보기" : "See detailed climate data"}</span>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                  className="shrink-0 text-[#475569] transition-transform group-open/deep:rotate-180"
                >
                  <path d="M5.5 9.5 12 16l6.5-6.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </summary>
              <div data-deep-body>
                {deep}
              </div>
            </details>
          </>
        ) : null}

      </div>

      <SiteFooter lang={lang} column="max-w-[680px]" />

      <OriginSheet open={originSheet} onClose={() => setOriginSheet(false)} lang={lang} value={originState.meta.slug} onPick={pickOrigin} />

      <HomeSearchOverlay
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        lang={lang}
        copy={homeCopy(lang)}
        cityIndex={cityIndex}
        onPick={(slug) => {
          setSearchOpen(false);
          router.push(`${base}/city/${slug}?from=${originState.meta.slug}`);
        }}
      />

      <CityPicker
        open={picker}
        onClose={() => setPicker(false)}
        lang={lang}
        title={s.compareAria}
        exclude={city.slug}
        onPick={(slug) => {
          trackGaEvent("compare_click", {
            city: city.slug,
            target: `${city.slug}-vs-${slug}`,
            week,
            lang,
            source: "picker",
          });
          router.push(`${base}/compare/${city.slug}-vs-${slug}/w${week}`);
        }}
      />
    </div>
  );
}

/* ------------------------------------------------- 4. the three timings as underline tabs */

function TimingTabs({
  lang,
  week,
  unit,
  timing,
  plan,
  texts: s,
  dedupeMetrics = false,
  onPick,
}: {
  lang: Lang;
  week: number;
  unit: "c" | "f";
  timing: ReturnType<typeof timingOf>;
  plan: ReturnType<typeof bestPlan>;
  texts: ReturnType<typeof cityCopy>;
  /** the 3-second answer at the top already printed the sunny run's two figures
   *  (`일주일에 비 N일 · 낮 최고 N°C`), so its tab keeps only the span label */
  dedupeMetrics?: boolean;
  onPick: (w: number, key: string) => void;
}) {
  const ko = lang === "ko";
  const cards = [
    {
      key: "sunny" as const,
      tone: "ideal" as const,
      title: s.cardSunny,
      a: timing.dry.a,
      b: timing.dry.b,
      rain: timing.dry.rain,
      hi: timing.dry.hi,
    },
    {
      key: "quiet" as const,
      tone: "clear" as const,
      title: s.cardQuiet,
      a: plan.alt.a,
      b: plan.alt.b,
      rain: plan.alt.rain,
      hi: plan.alt.tmax,
    },
    {
      key: "wet" as const,
      tone: "wet" as const,
      title: s.cardWet,
      a: plan.wet.a,
      b: plan.wet.b,
      rain: plan.wet.rain,
      hi: plan.wet.tmax,
    },
  ];
  // the tab whose run holds the selected week; if the week sits in none of the three,
  // the clearest run is shown (the tab still selects its first week when tapped)
  const current = cards.find((c) => inRun(week, c.a, c.b)) ?? cards[0];

  return (
    <section aria-label={s.timingTitle} className="pt-[16px]">
      <h2 className="m-0 text-t18 font-extrabold leading-[1.3] text-[#0F1728]">{s.timingTitle}</h2>
      <div role="group" aria-label={s.timingTitle} className="mt-[6px] flex w-full border-b border-[#E5E8EB]">
        {cards.map((card) => {
          const on = card.key === current.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => onPick(card.a, card.key)}
              aria-pressed={on}
              className={`-mb-px inline-flex h-[42px] flex-1 items-center justify-center gap-[3px] border-b-2 px-[2px] text-t14 leading-none transition-colors ${
                on
                  ? "border-[#0F1728] font-extrabold text-[#0F1728]"
                  : "border-transparent font-bold text-[#64748B] hover:text-[#0F1728]"
              }`}
            >
              {card.key === "quiet" ? (
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" className="shrink-0">
                  <path d="M5 19c0-6.5 5-11.5 13-12-1 8-6 12-11 12H5Z" stroke={on ? "#0F1728" : "#64748B"} strokeWidth="1.9" strokeLinejoin="round" />
                  <path d="M6 20c1.5-4.5 4-7.5 8-9.5" stroke={on ? "#0F1728" : "#64748B"} strokeWidth="1.9" strokeLinecap="round" />
                </svg>
              ) : (
                <span className="shrink-0">
                  <WeatherGlyph tone={card.tone} size={14} />
                </span>
              )}
              <span className="whitespace-nowrap">{card.title}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-[12px] flex items-baseline justify-between gap-3">
        <b className="min-w-0 text-t16 font-extrabold leading-[1.3] text-[#0F1728] tnum [word-break:keep-all]">
          {runLabel(current.a, current.b, lang)}
        </b>
        {!(dedupeMetrics && current.key === "sunny") ? (
          <span className="shrink-0 whitespace-nowrap text-t12 font-semibold leading-none text-[#475569] tnum">
            {rainValue(current.rain, lang)} · {ko ? "낮" : "High"} {toUnit(current.hi, unit)}°
          </span>
        ) : null}
      </div>
    </section>
  );
}

/* --------------------------------------------- 5. 52-week chart / monthly summary tabs */

function ChartTabs({
  city,
  lang,
  week,
  year,
  unit,
  texts: s,
  onPick,
  onCommit,
  holidayWeeks,
  holidayLabel,
  months,
}: {
  city: City;
  lang: Lang;
  week: number;
  year: number;
  unit: "c" | "f";
  texts: ReturnType<typeof cityCopy>;
  onPick: (w: number) => void;
  onCommit: (w: number, via: "pointer" | "keyboard", fromWeek: number) => void;
  holidayWeeks: Set<number>;
  holidayLabel: string;
  months: React.ReactNode;
}) {
  const ko = lang === "ko";
  const [view, setView] = useState<"chart" | "months">("chart");
  const tabs: { id: "chart" | "months"; label: string }[] = [
    { id: "chart", label: ko ? "52주 차트" : "52-week chart" },
    { id: "months", label: ko ? "월별 요약" : "Monthly" },
  ];
  return (
    <section aria-label={ko ? "52주 차트와 월별 요약" : "52-week chart and monthly summary"} className="pt-[16px]">
      <div role="group" aria-label={ko ? "차트 보기" : "Chart view"} className="flex w-full border-b border-[#E5E8EB]">
        {tabs.map((t) => {
          const on = view === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setView(t.id)}
              aria-pressed={on}
              className={`-mb-px inline-flex h-[42px] flex-1 items-center justify-center border-b-2 text-t14 leading-none transition-colors ${
                on
                  ? "border-[#0F1728] font-extrabold text-[#0F1728]"
                  : "border-transparent font-bold text-[#64748B] hover:text-[#0F1728]"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {view === "chart" ? (
        <div className="mt-[12px]">
          <p className="mb-0 mt-0 text-t12 font-semibold leading-[1.45] text-[#475569]">{s.chartSub}</p>
          <div className="mt-[8px]">
            <WeekChart
              city={city}
              lang={lang}
              week={week}
              year={year}
              unit={unit}
              onPick={onPick}
              onCommit={onCommit}
              holidayWeeks={holidayWeeks}
              holidayLabel={holidayLabel}
              texts={s}
            />
          </div>
        </div>
      ) : (
        <div className="mt-[12px]">{months}</div>
      )}
    </section>
  );
}
