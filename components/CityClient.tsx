"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  WEEKDAYS_EN,
  WEEKDAYS_KO,
  monthIndex,
  weekRangeShort,
  weekStart,
  weekYear,
} from "@/lib/format";
import { bestPlan, betterWeek } from "@/lib/best";
import { BAND_BG, gradeOf } from "@/lib/comfort";
import { seasonDotClass, seasonFor, seasonSentence, seasonToneClass } from "@/lib/seasons";
import type { Season } from "@/lib/seasons";
import { rainShort } from "@/lib/rain";
import { deltaText, outfitTransition, tempDelta, tempValue } from "@/lib/origin";
import {
  compactDays,
  conclusionFor,
  originVs,
  perWeekRain,
  spanShort,
  statRain,
  v3,
  weekName,
  weekSayOf,
  wetWindowLabel,
} from "@/lib/v3";
import { YearGrid } from "./YearGrid";
import { WeatherGlyph, type GlyphTone } from "./WeatherGlyph";
import { useCountryHolidays, useGeo } from "./useHolidays";
import { countryKo, holidayNotice, holidayWeeksOfYear, holidaysInWeek, type HolidayFile } from "@/lib/holidays";
import { OriginSheet } from "./OriginSheet";
import { CityPicker } from "./CityPicker";
import { trackCityView } from "@/lib/view-track";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { CitySummary } from "./CitySummary";
import { CountryFlag } from "./CountryFlag";
import { useUnit } from "./UnitProvider";
import { readFromParam } from "./visit";
import { canNativeShare, shareLink } from "./share";
import { trackGaEvent } from "@/lib/ga";
import { t } from "@/lib/i18n";
import type { City, CityMetaLite, Lang, Series } from "@/lib/types";

type OriginState = { meta: CityMetaLite; series: Series };

const BEAD_TONE = (bead: string): GlyphTone => (bead === "2" ? "wet" : bead === "1" ? "mixed" : "ideal");

/**
 * The city screen is two screens in one URL:
 *   /city/bangkok          — when to go (conclusion + three windows) and the 52-week grid
 *   /city/bangkok?w=20     — that week in detail, with the same grid underneath
 * The grid is the way in: a tap on a square opens that week without a reload.
 */
export function CityClient({
  city,
  lang,
  view,
  initialWeek,
  origin,
  originSeries,
}: {
  city: City;
  lang: Lang;
  /** "overview" when the URL carries no week, "week" when it does */
  view: "overview" | "week";
  initialWeek: number;
  origin: CityMetaLite;
  originSeries: Series;
}) {
  const s = v3(lang);
  const ui = t(lang);
  const { unit } = useUnit();
  const router = useRouter();
  const base = lang === "ko" ? "/ko" : "";

  const [week, setWeek] = useState(initialWeek);
  const [picker, setPicker] = useState(false);
  const [originSheet, setOriginSheet] = useState(false);
  const [originState, setOriginState] = useState<OriginState>({ meta: origin, series: originSeries });
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  /** the departure this screen settled on itself — a later server render must not undo it */
  const localOrigin = useRef(false);
  /** the departure a link named (`?from=`), read from the address bar after mount */
  const urlFrom = useRef<string | null>(null);
  const geo = useGeo();
  const holidayFile = useCountryHolidays(geo);
  const holidayLabel = geo?.country ? (lang === "ko" ? `${countryKo(geo.country)} 공휴일` : `${geo.country} holidays`) : "";

  const year = weekYear(week);
  const originName = lang === "ko" ? originState.meta.ko : originState.meta.en;
  const cityName = lang === "ko" ? city.ko : city.en;
  const country = lang === "ko" ? city.countryKo : city.countryEn;

  useEffect(() => {
    setWeek(initialWeek);
  }, [initialWeek]);

  // every route into a city lands here, so one look at the screen is one view
  useEffect(() => {
    trackCityView(city.slug);
  }, [city.slug]);

  useEffect(() => {
    // the screen already chose a departure (from the reader's IP or a tap); keep it
    if (localOrigin.current) return;
    setOriginState({ meta: origin, series: originSeries });
  }, [origin, originSeries]);

  // The page itself is the same for every reader, so the departure is worked out here:
  // `?from=` in the address bar first (a board row or the ticker named it), otherwise
  // the IP city from /api/geo. A new window or a reload asks again — a tap in this tab
  // is the only thing that moves it, and it travels in the links, not in storage.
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
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  };

  useEffect(() => {
    return () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    };
  }, []);

  /**
   * What a friend receives: the place, the week and the three numbers that decide
   * the trip — never a bare URL. The share sheet takes it on a phone; a desktop
   * browser copies the same line and link.
   */
  const shareCopy = () => {
    const w = view === "week" ? week : city.best[0][0];
    const k = city.weeks[w - 1];
    const band = gradeOf(k.rain, k.mm, k.tmax);
    const weather = `${band.emoji} ${lang === "ko" ? band.ko : band.en}`;
    const rain = perWeekRain(k.rain, lang, k.mm);
    const when = weekName(w, lang, weekYear(w));
    const temps =
      lang === "ko"
        ? `낮 ${tempValue(k.tmax, unit)}° / 밤 ${tempValue(k.tmin, unit)}°`
        : `High ${tempValue(k.tmax, unit)}° / Low ${tempValue(k.tmin, unit)}°`;
    if (view === "week") {
      return { title: `${cityName} ${when} · WhereSunny`, text: [weather, rain, temps].join(" · ") };
    }
    const [a, b] = city.best[0];
    const best = lang === "ko" ? `가장 맑은 2주 ${spanShort(a, b, lang, weekYear(a))}` : `Clearest 2 weeks: ${spanShort(a, b, lang, weekYear(a))}`;
    return { title: `${cityName} · WhereSunny`, text: [best, rain, weather].join(" · ") };
  };

  const onShare = async () => {
    const outcome = await shareLink({ ...shareCopy(), url: window.location.href });
    trackGaEvent("share", {
      method: canNativeShare() ? "native" : "clipboard",
      content_type: "city",
      item_id: city.slug,
      lang,
      result: outcome,
    });
    if (outcome === "copied") flash(ui.share.copied);
    else if (outcome === "failed") flash(ui.share.failed);
  };

  /** week changes stay on this screen: no reload, the whole page redraws for the new week */
  const changeWeek = (w: number) => {
    setWeek(w);
    const url = new URL(window.location.href);
    url.searchParams.set("w", String(w));
    url.searchParams.delete("mode");
    router.replace(url.pathname + url.search, { scroll: false });
  };

  /** the overview has no week of its own, so opening one is a real navigation */
  const openWeek = (w: number) => {
    router.push(`${base}/city/${city.slug}?w=${w}&from=${originState.meta.slug}`);
  };

  const pickOrigin = async (slug: string, meta: CityMetaLite) => {
    localOrigin.current = true;
    try {
      const res = await fetch(`/api/series/${slug}`);
      if (!res.ok) throw new Error("series");
      const data = (await res.json()) as { series: Series };
      setOriginState({ meta, series: data.series });
      const url = new URL(window.location.href);
      url.searchParams.set("from", slug);
      window.history.replaceState(null, "", url.toString());
    } catch {
      const url = new URL(window.location.href);
      url.searchParams.set("from", slug);
      router.replace(url.pathname + url.search);
    }
  };

  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-screen px-5 pb-[30px]">
        <SiteHeader lang={lang} />

        {toast ? (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2 rounded-full bg-[#0F1728] px-4 py-2 text-[12.5px] font-semibold text-white shadow-[0_8px_24px_-8px_rgba(15,23,40,.6)]"
          >
            {toast}
          </div>
        ) : null}

        {/* the back arrow rides next to the title, so the logo above never moves */}
        <div className="mt-3 flex items-start gap-[10px]">
          <Link
            href={base || "/"}
            aria-label={lang === "ko" ? "뒤로" : "Back"}
            className="mt-[4px] grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full border border-line bg-white text-[#334155] shadow-[0_1px_2px_rgba(15,23,40,.05)]"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M14.5 5.5 8 12l6.5 6.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="m-0 text-[30px] font-extrabold leading-[1.12] tracking-[-0.05em] [word-break:keep-all]">{cityName}</h1>
            <button
              type="button"
              onClick={() => setOriginSheet(true)}
              className="mt-1.5 inline-flex items-center gap-1 text-[13.5px] font-semibold tracking-[-0.015em] text-[#475569]"
            >
              <CountryFlag cc={city.cc} className="text-[13.5px] leading-none" />
              {country} · {lang === "ko" ? `${originName}에서 출발` : `from ${originName}`}
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M5.5 9.5 12 16l6.5-6.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
          <button
            type="button"
            onClick={onShare}
            aria-label={ui.share.action}
            className="mt-[4px] grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full border border-line bg-white text-[#334155] shadow-[0_1px_2px_rgba(15,23,40,.05)]"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 15.5V4.5M8 8.2l4-3.7 4 3.7M5.5 14v5.5h13V14" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>

        {view === "week" ? (
          <WeekView
            city={city}
            lang={lang}
            week={week}
            year={year}
            originName={originName}
            origin={originState}
            onChangeWeek={changeWeek}
            onCompare={() => setPicker(true)}
            holidays={holidayFile}
            holidayCountry={geo?.country ?? null}
          />
        ) : (
          <OverviewView
            city={city}
            lang={lang}
            onOpenWeek={openWeek}
            holidays={holidayFile}
            holidayLabel={holidayLabel}
          />
        )}

        {view === "overview" ? <CitySummary city={city} lang={lang} /> : null}
        <SiteFooter lang={lang} className="mt-6" />
      </div>

      <OriginSheet
        open={originSheet}
        onClose={() => setOriginSheet(false)}
        lang={lang}
        value={originState.meta.slug}
        onPick={pickOrigin}
      />

      {view === "week" ? (
        <CityPicker
          open={picker}
          onClose={() => setPicker(false)}
          lang={lang}
          title={s.compareLink}
          exclude={city.slug}
          onPick={(slug) => router.push(`${base}/compare/${city.slug}-vs-${slug}/w${week}`)}
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------- the year first */

function OverviewView({
  city,
  lang,
  onOpenWeek,
  holidays,
  holidayLabel,
}: {
  city: City;
  lang: Lang;
  onOpenWeek: (w: number) => void;
  holidays: HolidayFile | null;
  holidayLabel: string;
}) {
  const s = v3(lang);
  const { unit } = useUnit();
  const plan = useMemo(() => bestPlan(city), [city]);
  const { peak, alt, wet } = plan;
  const year = weekYear(peak.a);
  const band = gradeOf(peak.rain, peak.mm, peak.tmax);

  /** the country's arrival season for the month each window opens in */
  const seasonOf = (w: number): Season | null => seasonFor(city.season, monthIndex(w, weekYear(w)));

  const windows: {
    key: "peak" | "alt" | "wet";
    tone: GlyphTone;
    title: string;
    span: string;
    detail: string;
    season: Season | null;
    best?: boolean;
  }[] = [
    {
      key: "peak",
      tone: gradeOf(peak.rain, peak.mm, peak.tmax).tone,
      title: s.bestPeak,
      span: spanShort(peak.a, peak.b, lang, year),
      detail: perWeekRain(peak.rain, lang, peak.mm),
      season: seasonOf(peak.a),
      best: true,
    },
    {
      key: "alt",
      tone: gradeOf(alt.rain, alt.mm, alt.tmax).tone,
      title: s.bestAlt,
      span: spanShort(alt.a, alt.b, lang, year),
      detail: perWeekRain(alt.rain, lang, alt.mm),
      season: seasonOf(alt.a),
    },
    {
      key: "wet",
      tone: gradeOf(wet.rain, wet.mm, wet.tmax).tone,
      title: s.bestWet,
      span: spanShort(wet.a, wet.b, lang, year),
      detail: perWeekRain(wet.rain, lang, wet.mm),
      season: seasonOf(wet.a),
    },
  ];

  return (
    <>
      <section className="relative mt-[18px] overflow-hidden rounded-[24px] border border-line bg-white px-5 pb-[20px] pt-[22px] shadow-[0_2px_6px_rgba(15,23,40,.05),0_22px_44px_-30px_rgba(15,23,40,.4)]">
        <div className="pointer-events-none absolute -right-[70px] -top-[90px] h-[210px] w-[210px] rounded-full bg-[radial-gradient(circle,rgba(245,166,54,.22),rgba(245,166,54,0)_70%)]" />
        <p className="relative m-0 flex items-center gap-[5px] text-[13px] font-extrabold tracking-[-0.02em] text-[#A85B00]">
          <WeatherGlyph tone={band.tone} size={17} />
          {s.heroWhenTag}
        </p>
        <h2 className="relative mb-0 mt-[7px] text-[30px] font-extrabold leading-[1.16] tracking-[-0.05em] text-[#0F1728] tnum">
          {compactDays(peak.a, peak.b, lang, year)}
        </h2>
        <p className="relative mb-0 mt-[9px] text-[14px] font-bold leading-[1.45] tracking-[-0.02em] text-[#334155] tnum [word-break:keep-all]">
          {lang === "ko"
            ? `낮 ${tempValue(peak.tmax, unit)}° / 밤 ${tempValue(peak.tmin, unit)}° · ${perWeekRain(peak.rain, lang)}`
            : `High ${tempValue(peak.tmax, unit)}° / Low ${tempValue(peak.tmin, unit)}° · ${perWeekRain(peak.rain, lang)}`}
        </p>
      </section>

      <section className="mt-[28px]">
        <h2 className="m-0 text-[20px] font-extrabold tracking-[-0.038em] text-[#0F1728]">{s.whenTitle}</h2>
        <p className="mb-0 mt-[5px] text-[13.5px] font-semibold tracking-[-0.015em] text-[#475569]">{s.whenSub}</p>

        <div className="mt-3 flex flex-col gap-[9px]">
          {windows.map((w) => (
            <button
              key={w.key}
              type="button"
              onClick={() => onOpenWeek(w.key === "wet" ? wet.a : w.key === "alt" ? alt.a : peak.a)}
              className={`flex w-full items-center gap-[13px] rounded-[18px] border px-[15px] py-[15px] text-left ${
                w.best
                  ? "border-[#F4DDB4] bg-[linear-gradient(180deg,#FFFDF8_0%,#FFFFFF_60%)] shadow-[0_2px_6px_rgba(168,91,0,.06)]"
                  : "border-line bg-white shadow-[0_1px_2px_rgba(15,23,40,.04)]"
              }`}
            >
              <span
                className={`grid h-[42px] w-[42px] shrink-0 place-items-center rounded-[14px] ${
                  w.best ? "border border-[#FBE5BE] bg-[#FFF7E8]" : "bg-white"
                }`}
              >
                <WeatherGlyph tone={w.tone} size={26} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <b className="min-w-0 flex-1 text-[16px] font-extrabold leading-[1.25] tracking-[-0.035em] text-[#0F1728]">
                    {w.title}
                  </b>
                  <span className="shrink-0 whitespace-nowrap text-[12px] font-bold tracking-[-0.02em] text-[#475569] tnum">{w.span}</span>
                </span>
                <span className="mt-1 block text-[13px] font-semibold leading-[1.35] text-[#475569] tnum">{w.detail}</span>
                {w.season ? (
                  <span className={`mt-[3px] block text-[12.5px] font-bold leading-[1.3] tracking-[-0.015em] ${seasonToneClass(w.season.state)}`}>
                    {seasonSentence(w.season, lang)}
                  </span>
                ) : null}
              </span>
              <svg className="shrink-0 text-[#64748B]" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M9.5 5.5 16 12l-6.5 6.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          ))}
        </div>
      </section>

      <section className="mt-[30px]">
        <h2 className="m-0 text-[19px] font-extrabold tracking-[-0.038em] text-[#0F1728]">
          {s.gridTitle}
        </h2>
        <p className="mb-0 mt-[5px] text-[12.5px] font-semibold tracking-[-0.012em] text-[#475569]">{s.gridTapHint}</p>
        <div className="mt-3 rounded-[20px] border border-line bg-white px-5 pb-[15px] pt-4 shadow-[0_1px_2px_rgba(15,23,40,.04)]">
          <YearGrid
            city={city}
            lang={lang}
            year={year}
            week={0}
            onPick={onOpenWeek}
            large
            holidayWeeks={holidayWeeksOfYear(holidays, year)}
            holidayLabel={holidayLabel}
          />
          <p className="mb-0 mt-[14px] flex items-start gap-[7px] border-t border-line-soft pt-3 text-[13.5px] font-bold leading-[1.45] tracking-[-0.02em] text-[#0F1728] [word-break:keep-all]">
            <span aria-hidden="true" className={`mt-[4px] inline-block h-3 w-3 shrink-0 rounded-[4px] ${BAND_BG.wet}`} />
            {(() => {
              const label = wetWindowLabel(city, lang);
              return label ? s.wetNote(label) : s.wetEven;
            })()}
          </p>
        </div>
      </section>
    </>
  );
}

/* ---------------------------------------------------------------- week view */

function WeekView({
  city,
  lang,
  week,
  year,
  originName,
  origin,
  onChangeWeek,
  onCompare,
  holidays,
  holidayCountry,
}: {
  city: City;
  lang: Lang;
  week: number;
  year: number;
  originName: string;
  origin: OriginState;
  onChangeWeek: (w: number) => void;
  onCompare: () => void;
  holidays: HolidayFile | null;
  holidayCountry: string | null;
}) {
  const s = v3(lang);
  const { unit } = useUnit();
  const k = city.weeks[week - 1];
  const o = {
    tmax: origin.series.tmax[week - 1],
    tmin: origin.series.tmin[week - 1],
  };
  const band = gradeOf(k.rain, k.mm, k.tmax);
  const season = seasonFor(city.season, monthIndex(week, year));
  const conclusion = conclusionFor(k.score, k.rain, k.mm, k.tmax);
  const urgent = conclusion === "wet" || conclusion === "mixed";
  const alt = useMemo(() => betterWeek(city, week), [city, week]);
  const holiday = holidayCountry ? holidayNotice(holidaysInWeek(holidays, year, week), lang, holidayCountry) : null;
  const outfit = outfitTransition(k.tmax, o.tmax);
  const delta = tempDelta(k.tmax, o.tmax, unit);
  const cityName = lang === "ko" ? city.ko : city.en;
  const base = lang === "ko" ? "/ko" : "";

  const days = Array.from({ length: 7 }).map((_, i) => {
    const d = weekStart(week, year);
    d.setUTCDate(d.getUTCDate() + i);
    return {
      dow: (lang === "ko" ? WEEKDAYS_KO : WEEKDAYS_EN)[d.getUTCDay()],
      date: d.getUTCDate(),
      tone: BEAD_TONE(k.beads[i] ?? "0"),
    };
  });

  const altLabel = alt ? weekName(alt.w, lang, year) : "";
  const nudgeTitle = alt
    ? conclusion === "wet"
      ? k.rain - alt.rain >= 2
        ? s.betterMoveWet(altLabel)
        : s.betterMoveWetSmall(altLabel)
      : s.betterMoveMixed(altLabel)
    : "";
  const nudge = alt ? (
    <button
      type="button"
      onClick={() => onChangeWeek(alt.w)}
      className="mt-[12px] flex w-full items-center gap-3 rounded-[18px] border border-[#F4DDB4] bg-[linear-gradient(180deg,#FFFDF8_0%,#FFFFFF_60%)] px-[15px] py-[14px] text-left shadow-[0_2px_6px_rgba(168,91,0,.06)]"
    >
      <span className="grid h-[40px] w-[40px] shrink-0 place-items-center rounded-[13px] border border-[#FBE5BE] bg-[#FFF7E8]">
        <WeatherGlyph tone={alt ? gradeOf(alt.rain, alt.mm, alt.tmax).tone : "ideal"} size={24} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-bold leading-[1.3] tracking-[-0.03em] text-[#0F1728] [word-break:keep-all]">
          {nudgeTitle}
        </span>
        <span className="mt-[3px] block text-[13px] font-semibold leading-[1.35] text-[#475569] tnum">
          {weekRangeShort(alt.w, lang, year)} · {lang === "ko" ? "비" : "rain:"} {rainShort(alt.rain, lang)} ·{" "}
          {tempValue(alt.tmax, unit)}° / {tempValue(alt.tmin, unit)}°
        </span>
      </span>
      <svg className="shrink-0 text-[#64748B]" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M9.5 5.5 16 12l-6.5 6.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  ) : null;

  return (
    <>
      <section className="relative mt-[18px] overflow-hidden rounded-[24px] border border-line bg-white px-5 pb-[18px] pt-[22px] shadow-[0_2px_6px_rgba(15,23,40,.05),0_22px_44px_-30px_rgba(15,23,40,.4)]">
        <div className="pointer-events-none absolute -right-[70px] -top-[90px] h-[210px] w-[210px] rounded-full bg-[radial-gradient(circle,rgba(245,166,54,.22),rgba(245,166,54,0)_70%)]" />
        <h2 className="relative m-0 text-[25px] font-extrabold leading-[1.32] tracking-[-0.045em] text-[#0F1728] [text-wrap:balance] [word-break:keep-all]">
          <span className="mr-[5px] inline-block translate-y-[-1px] align-middle">
            <WeatherGlyph tone={band.tone} size={26} />
          </span>
          {cityName} {weekName(week, lang, year)},
          <br />
          {s.conclusion[conclusion]}
        </h2>

        <div className="relative mt-[17px] grid grid-cols-3 rounded-[16px] bg-[#F6F8FC] px-0.5 py-[14px]">
          <div className="px-1 text-center">
            <span className="block text-[12.5px] font-semibold leading-[1.3] text-[#475569]">{s.dayNight}</span>
            <b className="mt-[5px] block whitespace-nowrap text-[19px] font-extrabold leading-[1.2] tracking-[-0.04em] text-[#0F1728] tnum">
              {tempValue(k.tmax, unit)}° / {tempValue(k.tmin, unit)}°
            </b>
          </div>
          <div className="relative px-1 text-center before:absolute before:inset-y-1 before:left-0 before:w-px before:bg-[#E3E9F1]">
            <span className="block text-[12.5px] font-semibold leading-[1.3] text-[#475569]">{s.weekRain}</span>
            <b className="mt-[5px] block whitespace-nowrap text-[19px] font-extrabold leading-[1.2] tracking-[-0.04em] text-[#0F1728]">
              {statRain(k.rain, lang)}
            </b>
            <span className="mt-[3px] block text-[12px] font-semibold leading-[1.25] text-[#5A6678] tnum">
              {lang === "ko" ? `강수 ${Math.round(k.mm)}mm` : `${Math.round(k.mm)} mm`}
            </span>
          </div>
          <div className="relative px-1 text-center before:absolute before:inset-y-1 before:left-0 before:w-px before:bg-[#E3E9F1]">
            <span className="block text-[12.5px] font-semibold leading-[1.3] text-[#475569]">{originVs(lang, originName)}</span>
            <b className="mt-[5px] block whitespace-nowrap text-[19px] font-extrabold leading-[1.2] tracking-[-0.04em] text-[#0F1728] tnum">
              {deltaText(delta)}
            </b>
          </div>
        </div>

        {season ? (
          <p className="relative mb-0 mt-3 flex items-center gap-[6px] text-[12.5px] font-bold leading-[1.35] tracking-[-0.015em]">
            {season.state !== "normal" ? (
              <i aria-hidden="true" className={`inline-block h-[6px] w-[6px] shrink-0 rounded-full ${seasonDotClass(season.state)}`} />
            ) : null}
            <span className={seasonToneClass(season.state)}>{seasonSentence(season, lang)}</span>
          </p>
        ) : null}

        <div className="relative mt-3 flex items-center gap-[10px] rounded-[14px] border border-[#FBE5BE] bg-[#FFF7E8] px-[14px] py-[13px]">
          <span className="shrink-0 text-[12.5px] font-extrabold leading-[1.3] text-[#A85B00]">{s.outfit}</span>
          <span className="text-[15.5px] font-bold leading-[1.35] tracking-[-0.03em] text-[#2B2317] [word-break:keep-all]">
            {lang === "ko" ? outfit.ko : outfit.en}
          </span>
        </div>
      </section>

      {/* the reader's own long weekend: flights and hotels around it fill up */}
      {holiday ? (
        <div className="mt-[12px] flex items-start gap-[10px] rounded-[16px] border border-[#F2D9A8] bg-[#FFF8EA] px-[14px] py-[12px]">
          <svg
            aria-hidden="true"
            className="mt-[1px] shrink-0 text-[#A85B00]"
            width="16"
            height="16"
            viewBox="0 0 20 20"
            fill="none"
          >
            <rect x="2.6" y="4" width="14.8" height="13.4" rx="3" stroke="currentColor" strokeWidth="1.9" />
            <path d="M2.6 8.4h14.8" stroke="currentColor" strokeWidth="1.9" />
            <path d="M6.6 2.2v3M13.4 2.2v3" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            <circle cx="7" cy="12" r="1.15" fill="currentColor" />
            <circle cx="10.3" cy="12" r="1.15" fill="currentColor" />
            <circle cx="13.6" cy="12" r="1.15" fill="currentColor" />
          </svg>
          <span className="min-w-0">
            <b className="block text-[14px] font-extrabold leading-[1.3] tracking-[-0.025em] text-[#7A4700] [word-break:keep-all]">
              {holiday.title}
            </b>
            <span className="mt-[3px] block text-[12.5px] font-semibold leading-[1.45] text-[#8A6413] [word-break:keep-all]">
              {holiday.sub}
            </span>
          </span>
        </div>
      ) : null}

      {/* a wet week: the way out comes before the forecast */}
      {urgent ? nudge : null}

      <section className="mt-[28px]">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="m-0 text-[19px] font-extrabold tracking-[-0.038em] text-[#0F1728]">{s.week7}</h3>
          <span className="whitespace-nowrap text-[13px] font-semibold text-[#475569] tnum">
            {weekRangeShort(week, lang, year)}
          </span>
        </div>
        <div className="mt-3 rounded-[20px] border border-line bg-white px-[14px] pb-[13px] pt-4 shadow-[0_1px_2px_rgba(15,23,40,.04)]">
          <div className="grid grid-cols-7">
            {days.map((d, i) => (
              <div key={i} className="text-center leading-none">
                <span className="block text-[14px] font-bold text-[#334155]">{d.dow}</span>
                <span className="mt-1 block text-[13.5px] font-semibold text-[#475569] tnum">{d.date}</span>
                <span className="mt-2 flex justify-center leading-none">
                  <WeatherGlyph tone={d.tone} size={22} />
                </span>
              </div>
            ))}
          </div>
          <p className="mb-0 mt-[13px] flex items-center gap-[7px] border-t border-line-soft pt-3 text-[14.5px] font-bold tracking-[-0.025em] text-[#0F1728] [word-break:keep-all]">
            <WeatherGlyph
              tone={k.beads.includes("2") ? "wet" : k.beads.includes("1") ? "mixed" : "ideal"}
              size={19}
            />
            {s.weekSay[weekSayOf(band.tone)]}
          </p>
        </div>
      </section>

      <section className="mt-[30px]">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
          <h3 className="m-0 min-w-0 text-[19px] font-extrabold tracking-[-0.038em] text-[#0F1728]">
            {s.gridTitle}
          </h3>
          <Link
            href={`${base}/city/${city.slug}?from=${origin.meta.slug}`}
            className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-[12.5px] font-semibold text-[#475569] no-underline"
          >
            {s.gridBack}
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M9.5 5.5 16 12l-6.5 6.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
        </div>
        <div className="mt-3 rounded-[20px] border border-line bg-white px-5 pb-[15px] pt-4 shadow-[0_1px_2px_rgba(15,23,40,.04)]">
          <YearGrid
            city={city}
            lang={lang}
            year={year}
            week={week}
            onPick={onChangeWeek}
            large
            holidayWeeks={holidayWeeksOfYear(holidays, year)}
            holidayLabel={holidayCountry ? (lang === "ko" ? `${countryKo(holidayCountry)} 공휴일` : `${holidayCountry} holidays`) : ""}
          />
          <p className="mb-0 mt-[14px] flex items-start gap-[7px] border-t border-line-soft pt-3 text-[13.5px] font-bold leading-[1.45] tracking-[-0.02em] text-[#0F1728] [word-break:keep-all]">
            <span aria-hidden="true" className={`mt-[4px] inline-block h-3 w-3 shrink-0 rounded-[4px] ${BAND_BG.wet}`} />
            {(() => {
              const label = wetWindowLabel(city, lang);
              return label ? s.wetNote(label) : s.wetEven;
            })()}
          </p>
        </div>
      </section>

      <button
        type="button"
        onClick={onCompare}
        className="mt-[18px] flex h-[50px] w-full items-center justify-center rounded-[14px] border border-line bg-white text-[14px] font-bold tracking-[-0.02em] text-[#334155]"
      >
        {s.compareLink}
      </button>
    </>
  );
}
