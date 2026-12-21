"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toUnit, weekYear } from "@/lib/format";
import { bestPlan } from "@/lib/best";
import { timingOf } from "@/lib/timing";
import { gradeOf } from "@/lib/comfort";
import { rainDaysText } from "@/lib/timing-words";
import { placeOf } from "@/lib/labels";
import { outfitTransition, tempDelta } from "@/lib/origin";
import { inRun, packTips, rainValue, shareLine, weekDates, weekShort, weekTitle } from "@/lib/city-week";
import { cityCopy } from "@/lib/city-copy";
import { runLabel } from "@/lib/timing-words";
import { WeekChart } from "./WeekChart";
import { MonthSummary } from "./MonthSummary";
import { WeatherGlyph } from "./WeatherGlyph";
import { useCountryHolidays, useGeo } from "./useHolidays";
import { countryKo, holidayNotice, holidayWeeksOfYear, holidaysInWeek, type HolidayFile } from "@/lib/holidays";
import { OriginSheet } from "./OriginSheet";
import { CityPicker } from "./CityPicker";
import { trackCityView } from "@/lib/view-track";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { CitySummary } from "./CitySummary";
import { CityConclusionCard } from "./CityConclusionCard";
import { CityCrossLinks } from "./CityCrossLinks";
import type { CityCrossLinks as CrossLinks } from "@/lib/cross-links";
import { CountryFlag } from "./CountryFlag";
import { UnitToggle } from "./Toggles";
import { useUnit } from "./UnitProvider";
import { readFromParam } from "./visit";
import { canNativeShare, copyToClipboard, shareLink } from "./share";
import { trackGaEvent } from "@/lib/ga";
import type { City, CityMetaLite, Lang, Series } from "@/lib/types";

type OriginState = { meta: CityMetaLite; series: Series };

/**
 * One city screen, two columns.
 *
 *   left  — the city, the three timing cards, the 52-week chart, the "±3 weeks"
 *           insight, then the year cut into months
 *   right — the selected week, stuck to the screen while the year scrolls past:
 *           its real dates, rain, temperatures (with the departure city's delta),
 *           the reader's own holidays, what to pack, and the line to send a friend
 *
 * The week lives in `?w=`, so a link can name it and the chart, the cards and the
 * panel always agree. `/city/x` (no week) opens the same week the home card
 * recommends — the driest run's first week, from `lib/timing` — so a reader never
 * lands on one week from the home feed and another from the card.
 */
export function CityClient({
  city,
  lang,
  initialWeek,
  origin,
  originSeries,
  crossLinks,
  deep,
}: {
  city: City;
  lang: Lang;
  initialWeek: number;
  origin: CityMetaLite;
  originSeries: Series;
  /** the four sunny neighbours and three comparisons below the FAQ (server-built) */
  crossLinks?: CrossLinks;
  /** Phase 2 SSR deep body for Tier 1 cities (table, turning points, dates, FAQ, checklist, guides) */
  deep?: React.ReactNode;
}) {
  const s = cityCopy(lang);
  const { unit } = useUnit();
  const router = useRouter();
  const base = lang === "ko" ? "/ko" : "";

  const [week, setWeek] = useState(initialWeek);
  const [picker, setPicker] = useState(false);
  const [originSheet, setOriginSheet] = useState(false);
  const [originState, setOriginState] = useState<OriginState>({ meta: origin, series: originSeries });
  const [toast, setToast] = useState<string | null>(null);
  const [native, setNative] = useState(false);
  const toastTimer = useRef<number | null>(null);
  /** the departure this screen settled on itself — a later server render must not undo it */
  const localOrigin = useRef(false);
  /** the departure a link named (`?from=`), read from the address bar after mount */
  const urlFrom = useRef<string | null>(null);
  const geo = useGeo();
  const holidayFile = useCountryHolidays(geo);
  const holidayLabel = geo?.country ? (lang === "ko" ? `${countryKo(geo.country)} 공휴일` : `${geo.country} holidays`) : "";

  const year = weekYear(week);
  const plan = useMemo(() => bestPlan(city), [city]);
  const timing = useMemo(() => timingOf(city), [city]);
  const place = placeOf(city, lang);
  const originName = lang === "ko" ? originState.meta.ko : originState.meta.en;
  const k = city.weeks[week - 1];

  /**
   * ±3 weeks that carry at least 1.5 fewer rainy days and a daytime high of 10 °C or
   * more — the one case where moving the trip is worth saying out loud. The closest
   * week wins ties, because a reader can move a week more easily than a month.
   */
  const better = useMemo(() => {
    const cur = city.weeks[week - 1];
    let best: { w: number; n: number; dir: "before" | "after"; score: number } | null = null;
    for (let d = 1; d <= 3; d++) {
      for (const dir of ["before", "after"] as const) {
        const w = ((week - 1 + (dir === "after" ? d : -d) + 52) % 52) + 1;
        const nk = city.weeks[w - 1];
        if (nk.rain > cur.rain - 1.5) continue;
        if (nk.tmax < 10) continue;
        const score = (cur.rain - nk.rain) * 2 - d * 0.15;
        if (!best || score > best.score) best = { w, n: d, dir, score };
      }
    }
    return best;
  }, [city.weeks, week]);

  useEffect(() => {
    setWeek(initialWeek);
  }, [initialWeek]);

  useEffect(() => {
    setNative(canNativeShare());
  }, []);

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
      .then((r) => (r.ok ? (r.json() as Promise<{ slug: string; en: string; ko: string; cEn: string; cKo: string; series: Series }>) : null))
      .then((d) => {
        if (!live || !d || !d.series) return;
        localOrigin.current = true;
        setOriginState({
          meta: { slug: d.slug, en: d.en, ko: d.ko, cEn: d.cEn, cKo: d.cKo },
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

  const flash = (message: string) => {
    setToast(message);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2400);
  };

  useEffect(() => {
    return () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    };
  }, []);

  /**
   * A week change stays on this screen: no reload, no server render, and the address
   * bar keeps naming the week (so a copied URL opens the same one). `/w/20` links
   * collapse back to `?w=20`, which middleware rewrites to the cached week page.
   */
  const changeWeek = (w: number) => {
    if (w === week) return;
    setWeek(w);
    try {
      const url = new URL(window.location.href);
      url.pathname = url.pathname.replace(/\/w\/\w+\/?$/, "") || url.pathname;
      url.searchParams.set("w", String(w));
      window.history.replaceState(null, "", url.toString());
    } catch {
      /* an address bar the browser will not let us edit keeps the old URL */
    }
  };

  const pickOrigin = async (slug: string, meta: CityMetaLite) => {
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

  /** the line a friend receives: place, week, dates, three numbers — and the URL */
  const share = () =>
    shareLine({
      cityName: place.name,
      w: week,
      lang,
      unit,
      year,
      k,
      driest: inRun(week, timing.dry.a, timing.dry.b),
    });

  /** the URL the line carries: `?w=` always, so the recipient lands on this week */
  const shareUrl = () => {
    try {
      const url = new URL(window.location.href);
      url.pathname = url.pathname.replace(/\/w\/\w+\/?$/, "") || url.pathname;
      url.search = `?w=${week}`;
      return url.toString();
    } catch {
      return `${base}/city/${city.slug}?w=${week}`;
    }
  };

  const onShare = async () => {
    const outcome = await shareLink({ ...share(), url: shareUrl() });
    trackGaEvent("share", {
      method: canNativeShare() ? "native" : "clipboard",
      content_type: "city",
      item_id: city.slug,
      lang,
      result: outcome,
    });
    if (outcome === "copied") flash(s.copied);
    else if (outcome === "failed") flash(s.failed);
  };

  const onCopy = async () => {
    const ok = await copyToClipboard(`${share().text}\n${shareUrl()}`);
    trackGaEvent("share", {
      method: "clipboard",
      content_type: "city",
      item_id: city.slug,
      lang,
      result: ok ? "copied" : "failed",
    });
    flash(ok ? s.copied : s.failed);
  };

  return (
    <div className="home-bg min-h-screen">
      <div className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6 lg:px-8">
        <SiteHeader
          lang={lang}
          wide
          segmented
          origin={{
            name: originName,
            prefix: lang === "ko" ? "출발" : "From",
            ariaLabel: lang === "ko" ? "출발지 선택" : "Choose departure city",
            onClick: () => setOriginSheet(true),
          }}
        />

        {toast ? (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2 rounded-full bg-[#0F1728] px-4 py-2 text-[12.5px] font-semibold text-white shadow-[0_8px_24px_-8px_rgba(15,23,40,.6)]"
          >
            {toast}
          </div>
        ) : null}

        <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-7 lg:mt-5 lg:grid-cols-12 lg:gap-y-8">
          {/* ---------------------------------------------------------------- 1. the city */}
          <div className="lg:col-span-7 lg:row-start-1">
            <div className="flex items-start gap-2">
              <Link
                href={base || "/"}
                aria-label={lang === "ko" ? "뒤로" : "Back"}
                className="mt-[6px] grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full border border-line bg-white text-[#334155] shadow-[0_1px_2px_rgba(15,23,40,.05)]"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M14.5 5.5 8 12l6.5 6.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>

              <div className="min-w-0 flex-1">
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <h1 className="m-0 flex min-w-0 items-center gap-x-2 text-[26px] font-extrabold leading-[1.15] tracking-[-0.05em] text-[#0F1728] sm:text-[30px]">
                      <CountryFlag cc={city.cc} className="shrink-0 text-[22px] leading-none sm:text-[24px]" />
                      <span className="min-w-0 [word-break:keep-all]">{place.name}</span>
                      {place.country ? (
                        <span className="min-w-0 text-[15px] font-bold leading-none tracking-[-0.03em] text-[#5A6678] sm:text-[16px]">
                          · {place.country}
                        </span>
                      ) : null}
                    </h1>
                  </div>
                  <div className="flex shrink-0 items-center gap-[10px] self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setPicker(true)}
                      aria-label={s.compareAria}
                      className="inline-flex h-[36px] items-center gap-[5px] rounded-full bg-[#EFF6FF] px-[11px] text-[12.5px] font-semibold tracking-[-0.02em] text-[#1D4ED8]"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M4 8h11M4 8l3.2-3.2M4 8l3.2 3.2M20 16H9M20 16l-3.2-3.2M20 16l-3.2 3.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      <span className="whitespace-nowrap">{s.compare}</span>
                    </button>
                    <UnitToggle inline />
                  </div>
                </div>
              </div>
            </div>

            {/* the three-second answer, directly under the name */}
            <CityConclusionCard
              city={city}
              lang={lang}
              onCompare={() => setPicker(true)}
              compares={crossLinks?.compares}
              base={base}
            />
          </div>

          {/* ------------------------------------------------------- 2. the three timings */}
          <div className="lg:col-span-7 lg:row-start-2">
            <h2 className="m-0 text-[18px] font-extrabold tracking-[-0.038em] text-[#0F1728]">{s.timingTitle}</h2>
            <p className="mb-0 mt-[4px] text-[12.5px] font-semibold leading-[1.45] tracking-[-0.012em] text-[#475569] [word-break:keep-all]">
              {s.timingSub}
            </p>

            <div className="mt-3 grid grid-cols-3 gap-[7px] sm:gap-3">
              {[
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
              ].map((card) => {
                const on = inRun(week, card.a, card.b);
                return (
                  <button
                    key={card.key}
                    type="button"
                    onClick={() => changeWeek(card.a)}
                    aria-pressed={on}
                    className={`flex h-full flex-col rounded-[15px] border px-[10px] py-[10px] text-left transition-colors sm:px-[12px] ${
                      on
                        ? "border-[#0F1728] bg-white ring-2 ring-[#0F1728]"
                        : "border-line bg-white hover:border-[#D7DEE8]"
                    }`}
                  >
                    <span className="flex min-w-0 items-start gap-[5px]">
                      {card.key === "quiet" ? (
                        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" className="mt-[1px] shrink-0">
                          <path
                            d="M5 19c0-6.5 5-11.5 13-12-1 8-6 12-11 12H5Z"
                            stroke="#0C7C58"
                            strokeWidth="1.9"
                            strokeLinejoin="round"
                          />
                          <path d="M6 20c1.5-4.5 4-7.5 8-9.5" stroke="#0C7C58" strokeWidth="1.9" strokeLinecap="round" />
                        </svg>
                      ) : (
                        <span className="mt-[0px] shrink-0">
                          <WeatherGlyph tone={card.tone} size={17} />
                        </span>
                      )}
                      <b className="min-h-[30px] min-w-0 text-[12.5px] font-extrabold leading-[1.25] tracking-[-0.03em] text-[#0F1728] [word-break:keep-all]">
                        {card.title}
                      </b>
                    </span>
                    <span className="mt-[6px] block min-h-[30px] text-[12px] font-bold leading-[1.25] tracking-[-0.02em] text-[#334155] tnum sm:min-h-[15px]">
                      {runLabel(card.a, card.b, lang)}
                    </span>
                    <span className="mt-[2px] block text-[11.5px] font-semibold leading-[1.3] text-[#5A6678] tnum">
                      {rainValue(card.rain, lang)}
                    </span>
                    <span className="block text-[11.5px] font-semibold leading-[1.3] text-[#5A6678] tnum">
                      {lang === "ko" ? "낮" : "High"} {toUnit(card.hi, unit)}°
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ---------------------------------------------------------------- 3. the year */}
          <div className="lg:col-span-7 lg:row-start-3">
            <div className="rounded-[20px] border border-line bg-white px-4 pb-4 pt-4 shadow-[0_1px_2px_rgba(15,23,40,.04)] lg:px-5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                <h2 className="m-0 text-[18px] font-extrabold tracking-[-0.038em] text-[#0F1728]">{s.chartTitle}</h2>
                <span className="text-[11.5px] font-bold tracking-[-0.01em] text-[#5A6678]">{s.decade}</span>
              </div>
              <p className="mb-0 mt-[4px] text-[12.5px] font-semibold leading-[1.45] tracking-[-0.012em] text-[#475569]">
                {s.chartSub}
              </p>
              <div className="mt-3">
                <WeekChart
                  city={city}
                  lang={lang}
                  week={week}
                  year={year}
                  unit={unit}
                  onPick={changeWeek}
                  holidayWeeks={holidayWeeksOfYear(holidayFile, year)}
                  holidayLabel={holidayLabel}
                  texts={s}
                />
              </div>
            </div>

            {better ? (
              <div className="mt-3 flex flex-col items-start gap-2 rounded-[16px] border border-[#F4DDB4] bg-[linear-gradient(180deg,#FFFDF8_0%,#FFFFFF_60%)] px-[13px] py-[12px] shadow-[0_2px_6px_rgba(168,91,0,.05)] sm:flex-row sm:items-center sm:gap-3">
                <p className="m-0 min-w-0 flex-1 text-[13px] font-bold leading-[1.5] tracking-[-0.02em] text-[#334155] [word-break:keep-all]">
                  <span aria-hidden="true">💡 </span>
                  {s.banner(
                    weekShort(week, lang, year),
                    better.n,
                    better.dir === "before" ? s.bannerBefore : s.bannerAfter,
                    weekShort(better.w, lang, year),
                    rainDaysText(city.weeks[better.w - 1].rain, lang)
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => changeWeek(better.w)}
                  className="inline-flex h-[34px] shrink-0 items-center gap-1 rounded-full bg-[#0F1728] px-[13px] text-[12px] font-bold tracking-[-0.01em] text-white"
                >
                  {s.bannerCta(weekShort(better.w, lang, year))}
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M5 12h13M13 6.5 18.5 12 13 17.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
            ) : null}
          </div>

          {/* ------------------------------------------------------- 4. the selected week */}
          <div className="lg:col-span-5 lg:col-start-8 lg:row-span-4 lg:row-start-1">
            <div className="lg:sticky lg:top-20">
              <WeekPanel
                city={city}
                lang={lang}
                week={week}
                year={year}
                unit={unit}
                originName={originName}
                originSeries={originState.series}
                holidayFile={holidayFile}
                holidayCountry={geo?.country ?? null}
                native={native}
                texts={s}
                shareText={share().text}
                onShare={onShare}
                onCopy={onCopy}
              />
            </div>
          </div>

          {/* ------------------------------------------------------------ 5. the months */}
          <div className="lg:col-span-7 lg:row-start-4">
            <MonthSummary city={city} lang={lang} unit={unit} week={week} year={year} texts={s} />
          </div>
        </div>

        {deep ?? <CitySummary city={city} lang={lang} months={false} />}
        {crossLinks ? <CityCrossLinks links={crossLinks} city={{ en: city.en, ko: city.ko }} lang={lang} /> : null}
        <SiteFooter lang={lang} wide className="mt-6" />
      </div>

      <OriginSheet open={originSheet} onClose={() => setOriginSheet(false)} lang={lang} value={originState.meta.slug} onPick={pickOrigin} />

      <CityPicker
        open={picker}
        onClose={() => setPicker(false)}
        lang={lang}
        title={s.compareAria}
        exclude={city.slug}
        onPick={(slug) => router.push(`${base}/compare/${city.slug}-vs-${slug}/w${week}`)}
      />
    </div>
  );
}

/* --------------------------------------------------------- the week, in the aside */

function PanelRow({
  label,
  value,
  sub,
  badge,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  badge?: React.ReactNode;
}) {
  return (
    <div>
      <span className="block text-[11.5px] font-semibold leading-[1.25] tracking-[-0.01em] text-[#475569]">{label}</span>
      <b className="mt-[5px] block text-[14px] font-extrabold leading-[1.15] tracking-[-0.03em] text-[#0F1728] tnum [word-break:keep-all] min-[390px]:text-[14.5px] sm:text-[16.5px] sm:tracking-[-0.04em]">
        {value}
      </b>
      {badge ? <span className="mt-[3px] block">{badge}</span> : null}
      {sub ? <span className="mt-[3px] block text-[11px] font-semibold leading-[1.3] text-[#5A6678] tnum">{sub}</span> : null}
    </div>
  );
}

function WeekPanel({
  city,
  lang,
  week,
  year,
  unit,
  originName,
  originSeries,
  holidayFile,
  holidayCountry,
  native,
  texts: s,
  shareText,
  onShare,
  onCopy,
}: {
  city: City;
  lang: Lang;
  week: number;
  year: number;
  unit: "c" | "f";
  originName: string;
  originSeries: Series;
  holidayFile: HolidayFile | null;
  holidayCountry: string | null;
  native: boolean;
  texts: ReturnType<typeof cityCopy>;
  shareText: string;
  onShare: () => void;
  onCopy: () => void;
}) {
  const k = city.weeks[week - 1];
  const band = gradeOf(k.rain, k.mm, k.tmax);
  const originMax = originSeries.tmax[week - 1];
  const delta = tempDelta(k.tmax, originMax, unit);
  const outfit = outfitTransition(k.tmax, originMax);
  const tips = packTips(k, lang);
  const holiday = holidayCountry ? holidayNotice(holidaysInWeek(holidayFile, year, week), lang, holidayCountry) : null;
  const chilly = k.tmax < 10;
  const deltaSentence =
    delta >= 3
      ? s.warmer(originName, delta)
      : delta <= -3
        ? s.colder(originName, -delta)
        : s.similar(originName);
  const deltaTone = delta >= 3 ? "text-[#B45309]" : delta <= -3 ? "text-[#2C5F94]" : "text-[#5A6678]";
  // 3칸 카드 한 칸(390px에서 94.7px)에 한 줄로 들어가는 문장인지 — 출발지가 길거나 차이가
  // 두 자릿수면 억지로 한 줄에 밀어넣으면 옆 칸을 집고 넘어가므로 그때만 줄바꿈을 허용한다
  const deltaInline = originName.length <= 3 && Math.abs(delta) <= 9;

  return (
    <section
      aria-label={`${weekTitle(week, lang, year)} ${lang === "ko" ? "날씨" : "weather"}`}
      className="rounded-[22px] border border-line bg-white p-[16px] shadow-[0_2px_6px_rgba(15,23,40,.05),0_22px_44px_-32px_rgba(15,23,40,.42)] lg:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-extrabold uppercase tracking-[0.05em] text-[#A85B00]">{s.panelTag}</span>
        <span className="rounded-full bg-[#F4F6FA] px-[8px] py-[3px] text-[11.5px] font-bold tracking-[-0.01em] text-[#5A6678]">{s.decade}</span>
      </div>

      <h2 className="m-0 mt-[5px] text-[22px] font-extrabold leading-[1.2] tracking-[-0.045em] text-[#0F1728]">
        {weekTitle(week, lang, year)}
      </h2>
      <p className="mb-0 mt-[4px] text-[12.5px] font-semibold leading-[1.4] tracking-[-0.012em] text-[#475569] tnum">
        {weekDates(week, lang, year)}
      </p>

      <div className="mt-[10px] flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="inline-flex items-center gap-[5px] rounded-full bg-[#F4F6FA] px-[9px] py-[4px] text-[11.5px] font-bold tracking-[-0.015em] text-[#334155]">
          <WeatherGlyph tone={band.tone} size={13} />
          {lang === "ko" ? band.ko : band.en}
        </span>
      </div>

      <div className="mt-[11px] grid grid-cols-3 rounded-[16px] bg-[#F6F8FC] px-0.5 py-[12px]">
        <div className="relative px-[6px] text-center">
          <PanelRow
            label={s.rainFreq}
            value={rainValue(k.rain, lang)}
            sub={s.avgMm(Math.round(k.mm))}
          />
        </div>
        <div className="relative px-[6px] text-center before:absolute before:inset-y-1 before:left-0 before:w-px before:bg-[#E3E9F1]">
          <PanelRow
            label={s.tempRange}
            value={
              <>
                <span className="whitespace-nowrap">
                  {lang === "ko" ? "낮 " : ""}
                  {toUnit(k.tmax, unit)}° /
                </span>{" "}
                <span className="whitespace-nowrap">
                  {lang === "ko" ? "밤 " : ""}
                  {toUnit(k.tmin, unit)}°
                </span>
              </>
            }
            badge={
              chilly ? (
                <span className="inline-flex items-center gap-[3px] rounded-full bg-[#EAF2FE] px-[6px] py-[2px] text-[11.5px] font-bold text-[#2C5F94]">
                  <span aria-hidden="true">❄️</span>
                  {s.chilly}
                </span>
              ) : null
            }
            sub={
              <span
                className={`block text-[10px] tracking-[-0.03em] [word-break:keep-all] min-[390px]:text-[10.5px] sm:text-[11px] ${
                  deltaInline ? "min-[340px]:whitespace-nowrap" : ""
                } ${deltaTone}`}
              >
                {deltaSentence}
              </span>
            }
          />
        </div>
        <div className="relative px-[6px] text-center before:absolute before:inset-y-1 before:left-0 before:w-px before:bg-[#E3E9F1]">
          <PanelRow
            label={s.comfort}
            value={
              <>
                {s.scoreOf(k.score)}
                <span className="ml-[2px] whitespace-nowrap text-[11.5px] font-bold text-[#5A6678]">{s.scoreMax}</span>
              </>
            }
          />
        </div>
      </div>

      {holiday ? (
        <div className="mt-[10px] flex items-start gap-[9px] rounded-[14px] border border-[#F2D9A8] bg-[#FFF8EA] px-[12px] py-[10px]">
          <CountryFlag cc={holidayCountry ?? ""} className="mt-[1px] shrink-0 text-[15px] leading-none" />
          <span className="min-w-0">
            <b className="block text-[13px] font-extrabold leading-[1.3] tracking-[-0.025em] text-[#7A4700] [word-break:keep-all]">{holiday.title}</b>
            <span className="mt-[2px] block text-[11.5px] font-semibold leading-[1.45] text-[#8A6413] [word-break:keep-all]">{holiday.sub}</span>
          </span>
        </div>
      ) : null}

      <div className="mt-[10px] rounded-[14px] border border-[#FBE5BE] bg-[#FFF7E8] px-[12px] py-[10px]">
        <div className="flex items-baseline gap-[8px]">
          <span className="shrink-0 text-[11.5px] font-extrabold leading-[1.3] text-[#A85B00]">{s.outfit}</span>
          <span className="min-w-0 text-[13.5px] font-bold leading-[1.35] tracking-[-0.025em] text-[#2B2317] [word-break:keep-all]">
            {lang === "ko" ? outfit.ko : outfit.en}
          </span>
        </div>
        {tips.length ? (
          <div className="mt-[7px] flex flex-wrap items-center gap-[5px]">
            <span className="text-[11px] font-extrabold leading-none text-[#A85B00]">{s.pack}</span>
            {tips.map((t) => (
              <span key={t} className="rounded-full bg-white/80 px-[7px] py-[3px] text-[11px] font-bold leading-none text-[#5B4327]">
                {t}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      <div className="mt-[10px] rounded-[16px] border border-[#D8E5F5] bg-[#F4F8FE] px-[12px] py-[11px]">
        <div className="flex flex-col items-start gap-[1px] sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
          <b className="shrink-0 text-[13.5px] font-extrabold tracking-[-0.025em] text-[#0F1728] [word-break:keep-all]">{s.shareTitle}</b>
          <span className="text-[11.5px] font-semibold text-[#5A6678]">{s.shareSub}</span>
        </div>
        <p className="m-0 mt-[7px] rounded-[10px] bg-white/80 px-[9px] py-[7px] text-[11.5px] font-medium leading-[1.5] text-[#334155] [word-break:keep-all]">
          {shareText}
        </p>
        <div className="mt-[8px] flex gap-[6px]">
          {native ? (
            <button
              type="button"
              onClick={onShare}
              className="inline-flex h-[36px] flex-1 items-center justify-center gap-[5px] rounded-[11px] bg-[#0F1728] text-[12.5px] font-bold tracking-[-0.01em] text-white"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 15.5V4.5M8 8.2l4-3.7 4 3.7M5.5 14v5.5h13V14" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {s.shareAction}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onCopy}
            className={`inline-flex h-[36px] flex-1 items-center justify-center gap-[5px] rounded-[11px] text-[12.5px] font-bold tracking-[-0.01em] ${
              native ? "border border-[#C9D8EA] bg-white text-[#334155]" : "bg-[#0F1728] text-white"
            }`}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="8.5" y="8.5" width="11" height="11" rx="2.4" stroke="currentColor" strokeWidth="1.9" />
              <path d="M15.5 5.5H6.9A1.4 1.4 0 0 0 5.5 6.9v8.6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            </svg>
            {s.copyAction}
          </button>
        </div>
      </div>

      <p className="mb-0 mt-[9px] text-[11.5px] font-medium leading-[1.4] text-[#5A6678] [word-break:keep-all]">{s.panelNote}</p>
    </section>
  );
}
