"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { WEEKDAYS_EN, WEEKDAYS_KO, weekLabel, weekRangeShort, weekStart, weekYear } from "@/lib/format";
import { bestPlan, betterWeek } from "@/lib/best";
import { comfortBand } from "@/lib/comfort";
import { rainShort } from "@/lib/rain";
import { deltaText, outfitTransition, outfitWord, tempDelta } from "@/lib/origin";
import {
  compactDays,
  conclusionFor,
  longDays,
  originVs,
  perWeekRain,
  spanPhrase,
  spanShort,
  statRain,
  v3,
  weekName,
  weekSayOf,
  withJosa,
  yearSummary,
} from "@/lib/v3";
import { YearGrid } from "./YearGrid";
import { WeekSheet } from "./WeekSheet";
import { OriginSheet } from "./OriginSheet";
import { CityPicker } from "./CityPicker";
import { SiteHeader } from "./SiteHeader";
import { useUnit } from "./UnitProvider";
import type { City, CityMetaLite, Lang, Series, WeekCell } from "@/lib/types";

type OriginState = { meta: CityMetaLite; series: Series };

const BEAD_EMOJI = (bead: string) => (bead === "2" ? "🌧️" : bead === "1" ? "⛅" : "☀️");

export function CityClient({
  city,
  lang,
  mode,
  initialWeek,
  currentWeek,
  origin,
  originSeries,
}: {
  city: City;
  lang: Lang;
  mode: "week" | "best";
  initialWeek: number;
  currentWeek: number;
  origin: CityMetaLite;
  originSeries: Series;
}) {
  const s = v3(lang);
  const router = useRouter();
  const base = lang === "ko" ? "/ko" : "";

  const [week, setWeek] = useState(initialWeek);
  const [weekSheet, setWeekSheet] = useState(false);
  const [picker, setPicker] = useState(false);
  const [originSheet, setOriginSheet] = useState(false);
  const [originState, setOriginState] = useState<OriginState>({ meta: origin, series: originSeries });
  const [copied, setCopied] = useState(false);

  const year = weekYear(week);
  const originName = lang === "ko" ? originState.meta.ko : originState.meta.en;
  const cityName = lang === "ko" ? city.ko : city.en;
  const country = lang === "ko" ? city.countryKo : city.countryEn;

  useEffect(() => {
    setWeek(initialWeek);
  }, [initialWeek]);

  useEffect(() => {
    setOriginState({ meta: origin, series: originSeries });
  }, [origin, originSeries]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  /** week changes stay on this screen: no reload, the whole page redraws for the new week */
  const changeWeek = (w: number) => {
    setWeek(w);
    const url = new URL(window.location.href);
    url.searchParams.set("w", String(w));
    url.searchParams.delete("mode");
    router.replace(url.pathname + url.search, { scroll: false });
  };

  const openWeek = (w: number) => {
    router.push(`${base}/city/${city.slug}?w=${w}&from=${originState.meta.slug}`);
  };

  const pickOrigin = async (slug: string, meta: CityMetaLite) => {
    try {
      localStorage.setItem("ws-from", slug);
    } catch {
      /* ignore */
    }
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

        {copied ? (
          <div className="fixed left-1/2 top-16 z-40 -translate-x-1/2 rounded-full bg-[#0F1728] px-3 py-1.5 text-[12px] font-semibold text-white shadow-lg">
            {lang === "ko" ? "링크를 복사했어요" : "Link copied"}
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
              {country} · {lang === "ko" ? `${originName}에서 출발` : `from ${originName}`}
              {mode === "best" ? ` · ${s.datesYet}` : ""}
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M5.5 9.5 12 16l6.5-6.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
          <button
            type="button"
            onClick={copy}
            aria-label={lang === "ko" ? "공유" : "Share"}
            className="mt-[4px] grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full border border-line bg-white text-[#334155] shadow-[0_1px_2px_rgba(15,23,40,.05)]"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 15.5V4.5M8 8.2l4-3.7 4 3.7M5.5 14v5.5h13V14" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>

        {mode === "best" ? (
          <BestView city={city} lang={lang} onOpenWeek={openWeek} />
        ) : (
          <WeekView
            city={city}
            lang={lang}
            week={week}
            year={year}
            originName={originName}
            origin={originState}
            onChangeOrigin={() => setOriginSheet(true)}
            onChangeWeek={changeWeek}
            onOpenWeekSheet={() => setWeekSheet(true)}
          />
        )}

        {mode === "week" ? (
          <div className="mt-[26px] flex flex-col gap-2">
            <button
              type="button"
              onClick={() => router.push(`${base}/city/${city.slug}?mode=best&from=${originState.meta.slug}`)}
              className="flex h-[50px] w-full items-center justify-center gap-1.5 rounded-[14px] border border-line bg-white text-[14px] font-bold tracking-[-0.02em] text-[#334155]"
            >
              ✦ {s.bestLink}
            </button>
            <button
              type="button"
              onClick={() => setPicker(true)}
              className="flex h-[50px] w-full items-center justify-center rounded-[14px] border border-line bg-white text-[14px] font-bold tracking-[-0.02em] text-[#334155]"
            >
              {s.compareLink}
            </button>
          </div>
        ) : null}

        <footer className="mt-6 text-center text-[12px] font-semibold leading-[1.6] text-[#475569]">
          {s.foot}
          <div className="mt-1.5 flex justify-center gap-3">
            <a href={base ? `${base}/about` : "/about"} className="text-[#475569] no-underline">
              {s.about}
            </a>
            <a href={`${base ? `${base}/about` : "/about"}#data`} className="text-[#475569] no-underline">
              {s.data}
            </a>
            <a href={base ? `${base}/privacy` : "/privacy"} className="text-[#475569] no-underline">
              {s.privacy}
            </a>
          </div>
        </footer>
      </div>

      {mode === "week" ? (
        <WeekSheet
          open={weekSheet}
          onClose={() => setWeekSheet(false)}
          lang={lang}
          year={year}
          value={week}
          current={currentWeek}
          scores={city.weeks.map((c) => c.score)}
          onPick={changeWeek}
        />
      ) : null}

      <OriginSheet open={originSheet} onClose={() => setOriginSheet(false)} lang={lang} value={originState.meta.slug} onPick={pickOrigin} />

      {mode === "week" ? (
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

/* ---------------------------------------------------------------- week view */

function WeekView({
  city,
  lang,
  week,
  year,
  originName,
  origin,
  onChangeOrigin,
  onChangeWeek,
  onOpenWeekSheet,
}: {
  city: City;
  lang: Lang;
  week: number;
  year: number;
  originName: string;
  origin: OriginState;
  onChangeOrigin: () => void;
  onChangeWeek: (w: number) => void;
  onOpenWeekSheet: () => void;
}) {
  const s = v3(lang);
  const { unit } = useUnit();
  const k = city.weeks[week - 1];
  const o = {
    tmax: origin.series.tmax[week - 1],
    tmin: origin.series.tmin[week - 1],
  };
  const band = comfortBand(k.score);
  const conclusion = conclusionFor(k.score, k.rain, k.tmax);
  const urgent = conclusion === "wet" || conclusion === "mixed";
  const alt = useMemo(() => betterWeek(city, week), [city, week]);
  const outfit = outfitTransition(k.tmax, o.tmax);
  const delta = tempDelta(k.tmax, o.tmax, unit);
  const cityName = lang === "ko" ? city.ko : city.en;

  const days = Array.from({ length: 7 }).map((_, i) => {
    const d = weekStart(week, year);
    d.setUTCDate(d.getUTCDate() + i);
    return {
      dow: (lang === "ko" ? WEEKDAYS_KO : WEEKDAYS_EN)[d.getUTCDay()],
      date: d.getUTCDate(),
      emoji: BEAD_EMOJI(k.beads[i] ?? "0"),
    };
  });

  const altLabel = alt ? weekName(alt.w, lang, year) : "";
  const nudgeTitle = alt
    ? conclusion === "wet"
      ? k.rain - alt.rain >= 2
        ? s.betterMoveWet(altLabel)
        : s.betterMoveWetSmall(altLabel)
      : conclusion === "mixed"
      ? s.betterMoveMixed(altLabel)
      : s.betterClear(altLabel)
    : "";
  const nudge = alt ? (
    <button
      type="button"
      onClick={() => onChangeWeek(alt.w)}
      className={`mt-[12px] flex w-full items-center gap-3 rounded-[18px] border px-[15px] py-[14px] text-left ${
        urgent
          ? "border-[#F4DDB4] bg-[linear-gradient(180deg,#FFFDF8_0%,#FFFFFF_60%)] shadow-[0_2px_6px_rgba(168,91,0,.06)]"
          : "border-line bg-white shadow-[0_1px_2px_rgba(15,23,40,.04)]"
      }`}
    >
      <span
        className={`grid h-[40px] w-[40px] shrink-0 place-items-center rounded-[13px] text-[19px] leading-none ${
          urgent ? "border border-[#FBE5BE] bg-[#FFF7E8]" : "bg-[#EAF2FE]"
        }`}
      >
        ☀️
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-bold leading-[1.3] tracking-[-0.03em] text-[#0F1728] [word-break:keep-all]">
          {nudgeTitle}
        </span>
        <span className="mt-[3px] block text-[13px] font-semibold leading-[1.35] text-[#475569] tnum">
          {weekRangeShort(alt.w, lang, year)} · {lang === "ko" ? "비" : "rain:"} {rainShort(alt.rain, lang)} ·{" "}
          {Math.round(alt.tmax)}° / {Math.round(alt.tmin)}°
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
          {band.emoji} {cityName} {weekName(week, lang, year)},
          <br />
          {s.conclusion[conclusion]}
        </h2>

        <div className="relative mt-[17px] grid grid-cols-3 rounded-[16px] bg-[#F6F8FC] px-0.5 py-[14px]">
          <div className="px-1 text-center">
            <span className="block text-[12.5px] font-semibold leading-[1.3] text-[#475569]">{s.dayNight}</span>
            <b className="mt-[5px] block whitespace-nowrap text-[19px] font-extrabold leading-[1.2] tracking-[-0.04em] text-[#0F1728] tnum">
              {Math.round(k.tmax)}° / {Math.round(k.tmin)}°
            </b>
          </div>
          <div className="relative px-1 text-center before:absolute before:inset-y-1 before:left-0 before:w-px before:bg-[#E3E9F1]">
            <span className="block text-[12.5px] font-semibold leading-[1.3] text-[#475569]">{s.weekRain}</span>
            <b className="mt-[5px] block whitespace-nowrap text-[19px] font-extrabold leading-[1.2] tracking-[-0.04em] text-[#0F1728]">
              {statRain(k.rain, lang)}
            </b>
          </div>
          <div className="relative px-1 text-center before:absolute before:inset-y-1 before:left-0 before:w-px before:bg-[#E3E9F1]">
            <span className="block text-[12.5px] font-semibold leading-[1.3] text-[#475569]">{originVs(lang, originName)}</span>
            <b className="mt-[5px] block whitespace-nowrap text-[19px] font-extrabold leading-[1.2] tracking-[-0.04em] text-[#0F1728] tnum">
              {deltaText(delta)}
            </b>
          </div>
        </div>

        <div className="relative mt-3 flex items-center gap-[10px] rounded-[14px] border border-[#FBE5BE] bg-[#FFF7E8] px-[14px] py-[13px]">
          <span className="shrink-0 text-[12.5px] font-extrabold leading-[1.3] text-[#A85B00]">{s.outfit}</span>
          <span className="text-[15.5px] font-bold leading-[1.35] tracking-[-0.03em] text-[#2B2317] [word-break:keep-all]">
            {lang === "ko" ? outfit.ko : outfit.en}
          </span>
        </div>
      </section>

      {/* a wet or mixed week: the way out comes before anything else */}
      {urgent ? nudge : null}

      <section className="mt-[30px]">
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
                <span className="mt-2 block text-[20px] leading-none">{d.emoji}</span>
              </div>
            ))}
          </div>
          <p className="mb-0 mt-[13px] flex items-center gap-[7px] border-t border-line-soft pt-3 text-[14.5px] font-bold tracking-[-0.025em] text-[#0F1728] [word-break:keep-all]">
            <span className="text-[16px] leading-none">{BEAD_EMOJI(k.beads.includes("2") ? "2" : k.beads.includes("1") ? "1" : "0")}</span>
            {s.weekSay[weekSayOf(k.rain)]}
          </p>
        </div>
      </section>

      {/* a fine week: the clearer week is secondary information */}
      {!urgent && alt ? (
        <section className="mt-[30px]">
          <h3 className="mb-0 mt-0 text-[19px] font-extrabold tracking-[-0.038em] text-[#0F1728]">{s.betterTitle}</h3>
          {nudge}
        </section>
      ) : null}

      <section className="mt-[30px]">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="m-0 text-[19px] font-extrabold tracking-[-0.038em] text-[#0F1728]">{s.yearTitle}</h3>
          <button
            type="button"
            onClick={onOpenWeekSheet}
            aria-label={`${s.yearPick} · ${weekName(week, lang, year)}`}
            className="inline-flex items-center gap-1 whitespace-nowrap text-[13px] font-semibold text-[#475569]"
          >
            {s.yearNow(weekName(week, lang, year))}
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M5.5 9.5 12 16l6.5-6.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
        <div className="mt-3 rounded-[20px] border border-line bg-white px-5 pb-[15px] pt-4 shadow-[0_1px_2px_rgba(15,23,40,.04)]">
          <YearGrid city={city} lang={lang} year={year} week={week} onPick={onChangeWeek} />
          <p className="mb-0 mt-[13px] flex items-start gap-[7px] border-t border-line-soft pt-3 text-[14px] font-bold leading-[1.4] tracking-[-0.025em] text-[#0F1728] [word-break:keep-all]">
            <span className="mt-[3px] inline-block h-3 w-3 shrink-0 rounded-[4px] border-2 border-[#0F1728]" />
            {yearSummary(city, lang)}
          </p>
        </div>
      </section>
    </>
  );
}

/* ---------------------------------------------------------------- best-time view */

function BestView({
  city,
  lang,
  onOpenWeek,
}: {
  city: City;
  lang: Lang;
  onOpenWeek: (w: number) => void;
}) {
  const s = v3(lang);
  const plan = useMemo(() => bestPlan(city), [city]);
  const { peak, alt, wet } = plan;
  const year = weekYear(peak.a);
  const band = comfortBand(peak.score);
  const cityName = lang === "ko" ? city.ko : city.en;
  const when = spanPhrase(peak.a, peak.b, lang, year);

  const windows: {
    key: "peak" | "alt" | "wet";
    icon: string;
    title: string;
    span: string;
    detail: string;
    best?: boolean;
  }[] = [
    {
      key: "peak",
      icon: "☀️",
      title: s.bestPeak,
      span: spanShort(peak.a, peak.b, lang, year),
      detail: `${compactDays(peak.a, peak.b, lang, year)} · ${perWeekRain(peak.rain, lang)}`,
      best: true,
    },
    {
      key: "alt",
      icon: "🌤️",
      title: s.bestAlt,
      span: spanShort(alt.a, alt.b, lang, year),
      detail: `${compactDays(alt.a, alt.b, lang, year)} · ${perWeekRain(alt.rain, lang)}`,
    },
    {
      key: "wet",
      icon: "🌧️",
      title: s.bestWet,
      span: spanShort(wet.a, wet.b, lang, year),
      detail: `${compactDays(wet.a, wet.b, lang, year)} · ${perWeekRain(wet.rain, lang)}`,
    },
  ];

  return (
    <>
      <section className="relative mt-[18px] overflow-hidden rounded-[24px] border border-line bg-white px-5 pb-[18px] pt-[22px] shadow-[0_2px_6px_rgba(15,23,40,.05),0_22px_44px_-30px_rgba(15,23,40,.4)]">
        <div className="pointer-events-none absolute -right-[70px] -top-[90px] h-[210px] w-[210px] rounded-full bg-[radial-gradient(circle,rgba(245,166,54,.22),rgba(245,166,54,0)_70%)]" />
        <h2 className="relative m-0 text-[25px] font-extrabold leading-[1.32] tracking-[-0.045em] text-[#0F1728] [text-wrap:balance] [word-break:keep-all]">
          {band.emoji} {lang === "ko" ? withJosa(cityName, "은", "는") : cityName}
          <br />
          {lang === "ko" ? `${withJosa(when, "이", "가")} 제일 맑아요` : `${when} is clearest`}
        </h2>
        <p className="relative mb-0 mt-[7px] text-[15px] font-bold tracking-[-0.02em] text-[#A85B00] tnum">
          {longDays(peak.a, peak.b, lang, year)} · {s.twoWeeks}
        </p>

        <div className="relative mt-[17px] grid grid-cols-3 rounded-[16px] bg-[#F6F8FC] px-0.5 py-[14px]">
          <div className="px-1 text-center">
            <span className="block text-[12.5px] font-semibold leading-[1.3] text-[#475569]">{s.dayNight}</span>
            <b className="mt-[5px] block whitespace-nowrap text-[19px] font-extrabold leading-[1.2] tracking-[-0.04em] text-[#0F1728] tnum">
              {Math.round(peak.tmax)}° / {Math.round(peak.tmin)}°
            </b>
          </div>
          <div className="relative px-1 text-center before:absolute before:inset-y-1 before:left-0 before:w-px before:bg-[#E3E9F1]">
            <span className="block text-[12.5px] font-semibold leading-[1.3] text-[#475569]">{s.wkRain}</span>
            <b className="mt-[5px] block whitespace-nowrap text-[19px] font-extrabold leading-[1.2] tracking-[-0.04em] text-[#0F1728]">
              {statRain(peak.rain, lang)}
            </b>
          </div>
          <div className="relative px-1 text-center before:absolute before:inset-y-1 before:left-0 before:w-px before:bg-[#E3E9F1]">
            <span className="block text-[12.5px] font-semibold leading-[1.3] text-[#475569]">{s.outfit}</span>
            <b className="mt-[5px] block whitespace-nowrap text-[19px] font-extrabold leading-[1.2] tracking-[-0.04em] text-[#0F1728]">
              {outfitWord(lang, peak.tmax)}
            </b>
          </div>
        </div>

        <p className="relative mb-0 mt-3 flex items-start gap-[7px] text-[13.5px] font-semibold leading-[1.5] tracking-[-0.015em] text-[#475569] [word-break:keep-all]">
          <svg className="mt-[3px] shrink-0 text-[#C48A2A]" width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="3.6" y="5.2" width="16.8" height="15.2" rx="2.6" stroke="currentColor" strokeWidth="1.7" />
            <path d="M3.6 9.6h16.8M8.4 3.4v3.4M15.6 3.4v3.4M8.6 14.6l2.5 2.5 4.3-4.3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {s.bestLock}
        </p>

        <button
          type="button"
          onClick={() => onOpenWeek(peak.a)}
          className="relative mt-[13px] flex h-[50px] w-full items-center justify-center gap-[7px] rounded-[14px] bg-[linear-gradient(180deg,#F7AE43_0%,#EE9B22_100%)] text-[15px] font-extrabold tracking-[-0.025em] text-white shadow-[0_8px_20px_-10px_rgba(238,155,34,.85)]"
        >
          {s.weekLink}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M5 12h13M12.5 5.5 19 12l-6.5 6.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </section>

      <section className="mt-[30px]">
        <h3 className="m-0 text-[19px] font-extrabold tracking-[-0.038em] text-[#0F1728]">{s.bestHeading}</h3>
        <p className="mb-0 mt-[5px] text-[13.5px] font-semibold tracking-[-0.015em] text-[#475569]">{s.bestSub}</p>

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
                className={`grid h-[42px] w-[42px] shrink-0 place-items-center rounded-[14px] text-[20px] leading-none ${
                  w.best ? "border border-[#FBE5BE] bg-[#FFF7E8]" : "bg-[#F1F4F9]"
                }`}
              >
                {w.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <b className="min-w-0 flex-1 text-[17px] font-extrabold leading-[1.25] tracking-[-0.035em] text-[#0F1728]">
                    {w.title}
                  </b>
                  <span className="shrink-0 text-[13px] font-bold tracking-[-0.02em] text-[#475569]">{w.span}</span>
                </span>
                <span className="mt-1 block text-[13px] font-semibold leading-[1.35] text-[#475569] tnum">{w.detail}</span>
              </span>
              <svg className="shrink-0 text-[#64748B]" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M9.5 5.5 16 12l-6.5 6.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          ))}
        </div>

        <p className="mb-0 mt-[14px] text-[12.5px] font-semibold leading-[1.55] tracking-[-0.01em] text-[#475569] [word-break:keep-all]">
          {s.bestNote}
        </p>
      </section>
    </>
  );
}
