"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { t } from "@/lib/i18n";
import {
  dayLabel,
  dayRangeText,
  fortnights,
  monthIndex,
  weekLabel,
  weekOfMonth,
  weekRangeShort,
  weekSpanLabel,
  weekStart,
  weekYear,
  WEEKDAYS_EN,
  WEEKDAYS_KO,
} from "@/lib/format";
import { packingChips, weekStory } from "@/lib/verdict";
import { bestPlan, betterWeek, type Win } from "@/lib/best";
import { comfortScore, comfortState } from "@/lib/comfort";
import { deltaText, outfitLayer, outfitLine, originPackingChip, tempDelta, tempValue } from "@/lib/origin";
import { rainOf7, rainPerWeek, rainSentence, rainShort } from "@/lib/rain";
import { Beads, PackingIcon, ScoreRing, Star, TempPair, ComfortTag } from "./primitives";
import { Heatmap } from "./Heatmap";
import { RouteCard } from "./RouteCard";
import { WeekSheet } from "./WeekSheet";
import { CityPicker } from "./CityPicker";
import { OriginSheet } from "./OriginSheet";
import { LangToggle, UnitToggle } from "./Toggles";
import { useUnit } from "./UnitProvider";
import type { City, CityMetaLite, Lang, Series, WeekCell } from "@/lib/types";

type OriginState = { meta: CityMetaLite; series: Series };

function windowLabel(city: City, a: number, b: number, lang: Lang, year: number) {
  const la = weekLabel(a, lang, year);
  const lb = weekLabel(b, lang, year);
  if (lang === "ko") {
    const ma = la.replace(/\s\d주차$/, "");
    const mb = lb.replace(/\s\d주차$/, "");
    if (ma === mb) return `${ma} ${weekOfMonth(a, year)}–${weekOfMonth(b, year)}주차`;
    return `${la} – ${lb}`;
  }
  if (monthIndex(a, year) === monthIndex(b, year)) {
    return `${la}–${weekOfMonth(b, year)}`;
  }
  return `${la} – ${lb}`;
}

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
  const s = t(lang);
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
      <div className="mx-auto w-full max-w-screen px-5 pb-[26px]">
        <header className="sticky top-0 z-30 -mx-5 flex h-[54px] items-center justify-between bg-bg/80 px-5 backdrop-blur-md">
          <Link
            href={base || "/"}
            aria-label={s.city.back}
            className="grid h-[34px] w-[34px] place-items-center rounded-full border border-line bg-white text-ink2"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 5.5L8.5 12 15 18.5" />
            </svg>
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={copy}
              aria-label={s.city.share}
              className="grid h-[34px] w-[34px] place-items-center rounded-full border border-line bg-white text-ink2"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 15.5V4.5M8 8.2l4-3.7 4 3.7M5.5 14v5.5h13V14" />
              </svg>
            </button>
            <UnitToggle />
            <LangToggle lang={lang} />
          </div>
        </header>

        {copied ? (
          <div className="fixed left-1/2 top-16 z-40 -translate-x-1/2 rounded-full bg-ink px-3 py-1.5 text-[11.5px] font-semibold text-white shadow-lg">
            {s.city.linkCopied}
          </div>
        ) : null}

        <div className="pt-1">
          <button
            type="button"
            onClick={() => setOriginSheet(true)}
            className="inline-flex items-center gap-[4px] text-[9.5px] font-[680] uppercase tracking-[0.13em] text-muted2"
          >
            {s.city.originLine(originName)}
            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 9.5l6 6 6-6" />
            </svg>
          </button>
          <h1 className="m-0 mt-1 text-[31px] font-[790] leading-[1.05] tracking-[-0.045em]">
            {lang === "ko" ? city.ko : city.en}
          </h1>
          <div className="mt-1.5 text-[12px] font-[560] tracking-[-0.012em] text-muted">
            {lang === "ko" ? city.countryKo : city.countryEn}
            {mode === "week" ? (
              <>
                {" · "}
                {weekLabel(week, lang, year)} ({weekRangeShort(week, lang, year)}) · {year}
              </>
            ) : (
              <> · {lang === "ko" ? "10년 주간 평균" : "10-year weekly normals"}</>
            )}
          </div>
          {mode === "best" ? (
            <div className="mt-[10px] flex">
              <span className="inline-flex h-[26px] items-center rounded-full border border-amber-line bg-amber-soft px-[10px] text-[11.5px] font-[740] tracking-[-0.015em] text-[#9A5C00]">
                {s.best.badge}
              </span>
            </div>
          ) : null}
        </div>

        {mode === "best" ? (
          <BestView
            city={city}
            lang={lang}
            currentWeek={currentWeek}
            originName={originName}
            origin={originState}
            onOpenWeek={openWeek}
            onChangeOrigin={() => setOriginSheet(true)}
          />
        ) : (
          <WeekView
            city={city}
            lang={lang}
            week={week}
            year={year}
            currentWeek={currentWeek}
            originName={originName}
            origin={originState}
            onWeek={setWeek}
            onChangeOrigin={() => setOriginSheet(true)}
            onOpenWeekSheet={() => setWeekSheet(true)}
          />
        )}

        {mode === "week" ? (
          <>
            <button
              type="button"
              onClick={() => setPicker(true)}
              className="mt-[18px] flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#0B6FE8] text-[14.5px] font-[700] tracking-[-0.02em] text-white shadow-[0_8px_20px_-10px_rgba(11,111,232,.8)]"
            >
              {s.city.compareCta(lang === "ko" ? city.ko : city.en)}
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h13M12.5 5.5L19 12l-6.5 6.5" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => router.push(`${base}/city/${city.slug}?mode=best&from=${originState.meta.slug}`)}
              className="mt-2 flex h-[46px] w-full items-center justify-center gap-1.5 rounded-[14px] border border-line bg-white text-[13px] font-[680] tracking-[-0.015em] text-ink2"
            >
              ✦ {s.best.heading}
            </button>
          </>
        ) : null}

        <footer className="mt-6 text-center text-[10px] font-[500] leading-[1.6] text-[#9AA6B6]">
          {s.city.dataNote} · {lang === "ko" ? city.ko : city.en}
          {mode === "week" ? ` · ${weekRangeShort(week, lang, year)}` : ` · ${weekYear(bestPlan(city).peak.a)}`}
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
          onPick={setWeek}
        />
      ) : null}

      <OriginSheet open={originSheet} onClose={() => setOriginSheet(false)} lang={lang} value={originState.meta.slug} onPick={pickOrigin} />

      {mode === "week" ? (
        <CityPicker
          open={picker}
          onClose={() => setPicker(false)}
          lang={lang}
          title={s.city.pickCompare}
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
  currentWeek,
  originName,
  origin,
  onWeek,
  onChangeOrigin,
  onOpenWeekSheet,
}: {
  city: City;
  lang: Lang;
  week: number;
  year: number;
  currentWeek: number;
  originName: string;
  origin: OriginState;
  onWeek: (w: number) => void;
  onChangeOrigin: () => void;
  onOpenWeekSheet: () => void;
}) {
  const s = t(lang);
  const { unit } = useUnit();
  const k = city.weeks[week - 1];
  const o = {
    tmax: origin.series.tmax[week - 1],
    tmin: origin.series.tmin[week - 1],
    rain: origin.series.rain[week - 1],
    rh: origin.series.rh[week - 1],
  };
  const story = useMemo(() => weekStory(city, week, lang, year), [city, week, lang, year]);
  const code = (k.v ?? [0])[0];
  const showStory = code === 1 || code === 2 || code === 3 || k.score >= city.best[0][2] - 1;

  const alt = betterWeek(city, week);
  const best = city.best[0];

  const chips = packingChips(city, week, lang);
  const originChip = Math.abs(tempDelta(o.tmax, k.tmax, unit)) >= 8 || Math.round(o.tmax) <= 10 ? originPackingChip(lang, o.tmax) : null;
  const packing = originChip ? [originChip, ...chips].slice(0, 4) : chips;

  return (
    <>
      <RouteCard lang={lang} originName={originName} destName={lang === "ko" ? city.ko : city.en} origin={o} dest={k} onChangeOrigin={onChangeOrigin} />

      {showStory ? (
        <section className="mt-[14px] rounded-[18px] border border-amber-line bg-[linear-gradient(180deg,#FFF9EC_0%,#FFF6E3_100%)] px-4 pb-[15px] pt-[13px]">
          <div className="flex items-center gap-1.5 text-[9px] font-[750] uppercase tracking-[0.11em] text-[#B4781A]">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 1.8l1.9 6.6 6.6 1.9-6.6 1.9L12 18.8l-1.9-6.6L3.5 10.3l6.6-1.9z" />
              <path d="M19.4 15.2l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z" opacity=".75" />
            </svg>
            {s.city.verdictLabel}
          </div>
          <p className="mb-0 mt-[6px] text-[15.5px] font-[560] leading-[1.4] tracking-[-0.02em] text-[#7A5312] [word-break:keep-all]">
            {story.map((seg, i) =>
              seg.bold ? (
                <b key={i} className="font-[780] text-[#6B4008]">
                  {seg.text}
                </b>
              ) : (
                <span key={i}>{seg.text}</span>
              )
            )}
          </p>
        </section>
      ) : null}

      <article className="card mt-[14px] px-4 py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[9.5px] font-[700] uppercase tracking-[0.11em] text-muted2">
              {lang === "ko" ? city.ko : city.en} · {weekLabel(week, lang, year)}
            </div>
            <button type="button" onClick={onOpenWeekSheet} className="mt-[3px] block text-left">
              <h2 className="m-0 text-[18px] font-[770] leading-[1.25] tracking-[-0.035em] text-ink [word-break:keep-all]">
                {rainSentence(k.rain, lang)}
              </h2>
            </button>
          </div>
          <div className="flex shrink-0 flex-col items-center gap-[2px]">
            <ScoreRing score={k.score} size={54} />
            <ComfortTag score={k.score} lang={lang} />
          </div>
        </div>

        <div className="mt-[13px]">
          <Beads beads={k.beads} week={week} year={year} lang={lang} size={30} dates />
        </div>

        <div className="mt-3 flex items-center gap-[9px] border-t border-line-soft pt-[10px]">
          <span className="whitespace-nowrap text-[10px] font-[700] tracking-[-0.005em] text-muted2">{s.week.humidity}</span>
          <span className="h-[6px] flex-1 overflow-hidden rounded-full bg-[#EFF3F8]">
            <span className="block h-full rounded-full bg-[linear-gradient(90deg,#93B4D6,#7096BF)]" style={{ width: `${Math.min(100, k.rh)}%` }} />
          </span>
          <span className="text-[10.5px] font-[760] tracking-[-0.01em] text-ink2 tnum">{k.rh}%</span>
        </div>

        {(() => {
          const v = verdictLine(city, week, lang, year, k);
          if (!v) return null;
          return (
            <div className="mt-[11px] flex items-center gap-[5px] text-[12px] font-[620] tracking-[-0.015em] text-ink2">
              <svg className="shrink-0 text-good" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4.6 12.4l4.6 4.6L19.4 6.8" />
              </svg>
              <span>
                {v.map((seg, i) =>
                  seg.bold ? (
                    <b key={i} className="font-[760] text-good">
                      {seg.text}
                    </b>
                  ) : (
                    <span key={i}>{seg.text}</span>
                  )
                )}
              </span>
            </div>
          );
        })()}
      </article>

      {alt ? (
        <button
          type="button"
          onClick={() => onWeek(alt.w)}
          className="mt-[10px] flex w-full items-center gap-[10px] rounded-[14px] border border-amber-line bg-amber-soft px-[12px] py-[11px] text-left"
        >
          <span className="grid h-[28px] w-[28px] shrink-0 place-items-center rounded-[9px] border border-[#F7E3C0] bg-white text-amber-deep">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3.6" y="5.2" width="16.8" height="15.2" rx="2.6" />
              <path d="M3.6 9.6h16.8M8.4 3.4v3.4M15.6 3.4v3.4" />
            </svg>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[8.5px] font-[760] uppercase tracking-[0.1em] text-[#B4781A]">{s.week.nudgeLabel}</span>
            <span className="mt-[4px] block text-[11.5px] font-[560] leading-[1.45] tracking-[-0.012em] text-[#7A5312] [word-break:keep-all]">
              {s.week.nudge(
                alt.dir === "before" ? s.week.before : s.week.after,
                weekLabel(alt.w, lang, year),
                weekRangeShort(alt.w, lang, year),
                lang === "ko" ? rainShort(alt.rain, lang) : rainOf7(alt.rain, lang),
                alt.score,
                alt.scoreDiff
              )}
              {Math.abs(Math.round(alt.tmax) - Math.round(k.tmax)) >= 1
                ? s.week.nudgeTemp(Math.round(alt.tmax), Math.round(alt.tmax) - Math.round(k.tmax))
                : null}
            </span>
          </span>
          <svg className="shrink-0 text-[#C39A55]" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 9.5l6 6 6-6" />
          </svg>
        </button>
      ) : null}

      <div className="mt-[22px] flex items-baseline justify-between">
        <h2 className="m-0 text-[16px] font-[730] tracking-[-0.028em]">{s.city.heatTitle}</h2>
        <span className="text-[11.5px] font-[600] text-muted2">{s.city.heatHint}</span>
      </div>
      <div className="mt-2.5">
        <Heatmap
          city={city}
          lang={lang}
          year={year}
          selected={week}
          nowWeek={currentWeek}
          onSelect={onWeek}
          footLeft={
            <>
              <span className="mr-1 inline-block h-[7px] w-[7px] rounded-full bg-ink align-middle" />
              {s.city.footSel(comfortState(k.score, lang), comfortScore(k.score, lang))}
            </>
          }
          footRight={s.city.footBest(weekLabel(best[0], lang, year), comfortState(best[2], lang))}
        />
      </div>

      <div className="mt-[22px] flex items-baseline justify-between">
        <h2 className="m-0 text-[16px] font-[730] tracking-[-0.028em]">{s.city.bestTitle}</h2>
        <span className="text-[11px] font-[600] text-muted2">{s.city.bestAside}</span>
      </div>

      <div className="card mt-2.5 divide-y divide-line-soft px-4">
        {city.best.map((b, i) => {
          const [a, e, score] = b;
          const cell = city.weeks[a - 1];
          return (
            <button
              key={`${a}-${e}`}
              type="button"
              onClick={() => onWeek(a)}
              className="flex w-full items-center gap-3 py-[13px] text-left"
            >
              <span
                className={`grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full text-[12px] font-[750] ${
                  i === 0 ? "bg-amber-soft text-amber-deep" : "bg-[#F1F4F9] text-muted"
                }`}
              >
                {i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[15px] font-[720] tracking-[-0.025em] text-ink">{windowLabel(city, a, e, lang, year)}</span>
                  {cell.badge === "s" ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-amber-line bg-amber-soft px-1.5 py-[1px] text-[9.5px] font-bold text-amber-deep">
                      <Star size={9} />
                      Clear &amp; Shoulder
                    </span>
                  ) : cell.badge === "p" ? (
                    <span className="inline-flex items-center rounded-md border border-line bg-[#F1F4F9] px-1.5 py-[1px] text-[9.5px] font-bold text-muted">
                      {s.season.p}
                    </span>
                  ) : null}
                </span>
                <span className="mt-0.5 block text-[12px] font-medium text-muted">
                  {rainPerWeek((city.weeks[a - 1].rain + city.weeks[e - 1].rain) / 2, lang)} ·{" "}
                  <TempPair
                    tmax={(city.weeks[a - 1].tmax + city.weeks[e - 1].tmax) / 2}
                    tmin={(city.weeks[a - 1].tmin + city.weeks[e - 1].tmin) / 2}
                  />
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-[10px] font-[720] tracking-[-0.01em] text-muted2">{comfortState(score, lang)}</span>
                <span className="tnum block text-[19px] font-[790] tracking-[-0.04em] text-ink">
                  {score}
                  <span className="text-[10px] font-[650] tracking-normal text-muted2">/100</span>
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-[22px] flex items-baseline justify-between">
        <h2 className="m-0 text-[16px] font-[730] tracking-[-0.028em]">{s.city.packing}</h2>
        <span className="text-[11px] font-[600] text-muted2">{weekLabel(week, lang, year)}</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {packing.map((c, i) => (
          <span
            key={c}
            className={`inline-flex items-center gap-1.5 rounded-full border px-[11px] py-[7px] text-[12px] font-[640] shadow-[0_1px_2px_rgba(13,26,45,.04)] ${
              i === 0 && originChip ? "border-[#CFE0FA] bg-sky-soft text-[#0B5BB5]" : "border-line bg-white text-ink2"
            }`}
          >
            <PackingIcon kind={i === 0 ? "temp" : i === 1 ? "rain" : "air"} />
            {c}
          </span>
        ))}
      </div>
      <p className="mt-[9px] text-[10.5px] font-[550] tracking-[-0.008em] text-muted2">
        {lang === "ko"
          ? `출발지 ${originName} ${tempValue(o.tmax, unit)}°/${tempValue(o.tmin, unit)}° · 도착지 ${tempValue(k.tmax, unit)}°/${tempValue(k.tmin, unit)}° 기준`
          : `From ${originName} ${tempValue(o.tmax, unit)}°/${tempValue(o.tmin, unit)}° · to ${tempValue(k.tmax, unit)}°/${tempValue(k.tmin, unit)}°`}
      </p>

      <AdSlot lang={lang} />
    </>
  );
}

function verdictLine(city: City, week: number, lang: Lang, year: number, k: WeekCell) {
  const v = k.v;
  if (!v) return null;
  const [code, a, b] = v;
  if (code === 4) {
    return lang === "ko"
      ? [
          { text: "지난주보다 비가 " },
          { text: `${a}%`, bold: true },
          { text: " 줄었어요" },
        ]
      : [
          { text: "Rain drops " },
          { text: `${a}%`, bold: true },
          { text: " vs last week" },
        ];
  }
  if (code === 1) {
    return lang === "ko"
      ? [
          { text: `${weekLabel(b, lang, year)}보다 비가 ` },
          { text: `${a}%`, bold: true },
          { text: " 적어요" },
        ]
      : [
          { text: "Rain drops " },
          { text: `${a}%`, bold: true },
          { text: ` vs ${weekLabel(b, lang, year)}` },
        ];
  }
  return null;
}

/* ---------------------------------------------------------------- best view */

function BestView({
  city,
  lang,
  currentWeek,
  originName,
  origin,
  onOpenWeek,
  onChangeOrigin,
}: {
  city: City;
  lang: Lang;
  currentWeek: number;
  originName: string;
  origin: OriginState;
  onOpenWeek: (w: number) => void;
  onChangeOrigin: () => void;
}) {
  const s = t(lang);
  const { unit } = useUnit();
  const plan = useMemo(() => bestPlan(city), [city]);
  const { peak, alt, wet } = plan;
  const year = weekYear(peak.a);
  const nowYear = weekYear(currentWeek);
  const nowK = city.weeks[currentWeek - 1];

  const originAt = (win: Win) => ({
    tmax: (origin.series.tmax[win.a - 1] + origin.series.tmax[win.b - 1]) / 2,
    tmin: (origin.series.tmin[win.a - 1] + origin.series.tmin[win.b - 1]) / 2,
    rain: (origin.series.rain[win.a - 1] + origin.series.rain[win.b - 1]) / 2,
    rh: (origin.series.rh[win.a - 1] + origin.series.rh[win.b - 1]) / 2,
  });

  const oPeak = originAt(peak);
  const deltaPeak = tempDelta(peak.tmax, oPeak.tmax, unit);
  const days = fortnights(peak.a, year);
  const altDays = fortnights(alt.a, year);
  const wetDays = fortnights(wet.a, year);
  const altBefore = (peak.a - alt.a + 52) % 52;
  const altGap = altBefore <= 26 ? altBefore : (alt.a - peak.a + 52) % 52;

  const layer = outfitLayer(lang, peak.tmax, peak.tmin);
  const line = outfitLine(lang, peak.tmax, peak.tmin);
  const lineRest = line.startsWith(layer) ? line.slice(layer.length) : ` — ${line}`;

  const statSub =
    deltaPeak === 0
      ? s.best.deltaSame
      : deltaPeak > 0
      ? s.best.deltaWarmer(deltaPeak)
      : s.best.deltaCooler(-deltaPeak);

  return (
    <>
      <section className="relative mt-[14px] overflow-hidden rounded-[22px] bg-[linear-gradient(155deg,#0B1220_0%,#152A47_56%,#1E4270_100%)] px-[15px] pb-[14px] pt-4 text-white shadow-[0_2px_4px_rgba(11,18,32,.16),0_22px_44px_-26px_rgba(11,18,32,.6)]">
        <div className="pointer-events-none absolute -right-[80px] -top-[110px] h-[220px] w-[220px] rounded-full bg-[radial-gradient(circle,rgba(245,165,36,.36),rgba(245,165,36,0)_68%)]" />
        <div className="pointer-events-none absolute -bottom-[105px] -left-[85px] h-[170px] w-[170px] rounded-full bg-[radial-gradient(circle,rgba(11,111,232,.42),rgba(11,111,232,0)_70%)]" />

        <div className="relative">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-[6px] text-[9px] font-[760] uppercase tracking-[0.1em] text-[#FFCA7D]">
              <i className="h-[5px] w-[5px] rounded-full bg-[#FFC46A] shadow-[0_0_0_3px_rgba(255,196,106,.2)]" />
              {s.best.kicker}
            </span>
            <span className="text-[9px] font-[700] tracking-[0.12em] text-white/40">{year}</span>
          </div>

          <div className="mt-[11px] flex items-center justify-between gap-[10px]">
            <div className="min-w-0">
              <div className="text-[25px] font-[790] leading-[1.08] tracking-[-0.05em]">
                {dayLabel(days.start, lang)}
                <br />– {dayLabel(days.end, lang)}
              </div>
              <div className="mt-[6px] whitespace-nowrap text-[11px] font-[600] tracking-[-0.01em] text-white/60">
                {s.best.weeksSub(weekSpanLabel(peak.a, peak.b, lang, year), 14, originName)}
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-center">
              <ScoreRing score={peak.score} size={54} />
              <div className="mt-[3px]">
                <ComfortTag score={peak.score} lang={lang} onDark />
              </div>
            </div>
          </div>

          <div className="mt-[14px] flex border-t border-white/13 pt-3">
            <div className="min-w-0 flex-1">
              <div className="text-[8.5px] font-[740] uppercase tracking-[0.08em] text-white/50">{s.best.statRain}</div>
              <div className="mt-[5px] text-[15px] font-[780] tracking-[-0.035em]">{rainShort(peak.rain, lang)}</div>
              <div className="mt-[3px] truncate text-[9.5px] font-[560] tracking-[-0.005em] text-white/45">
                {s.best.statRainSub(originName, rainPerWeek(oPeak.rain, lang))}
              </div>
            </div>
            <div className="min-w-0 flex-1 border-l border-white/10 pl-[10px]">
              <div className="text-[8.5px] font-[740] uppercase tracking-[0.08em] text-white/50">{s.best.statTemp}</div>
              <div className="mt-[5px] text-[15px] font-[780] tracking-[-0.035em] tnum">
                {tempValue(peak.tmax, unit)}°<i className="px-[1px] text-[11px] font-[600] not-italic text-white/60">/</i>
                {tempValue(peak.tmin, unit)}°
              </div>
              <div className="mt-[3px] truncate text-[9.5px] font-[560] tracking-[-0.005em] text-white/45 tnum">
                {s.best.statTempSub(originName, `${tempValue(oPeak.tmax, unit)}°`, `${tempValue(oPeak.tmin, unit)}°`)}
              </div>
            </div>
            <div className="min-w-0 flex-1 border-l border-white/10 pl-[10px]">
              <button type="button" onClick={onChangeOrigin} className="text-left">
                <div className="text-[8.5px] font-[740] uppercase tracking-[0.08em] text-white/50">{s.best.statDelta(originName)}</div>
                <div className="mt-[5px] text-[15px] font-[780] tracking-[-0.035em] tnum">{deltaText(deltaPeak)}</div>
                <div className="mt-[3px] truncate text-[9.5px] font-[560] tracking-[-0.005em] text-white/45">{statSub}</div>
              </button>
            </div>
          </div>

          <div className="mt-[13px] rounded-[13px] border border-white/10 bg-white/[.07] px-[10px] pb-2 pt-[10px]">
            <div className="mb-[9px] flex justify-between text-[8.5px] font-[740] uppercase tracking-[0.09em] text-white/40">
              <span>{s.best.beadsTitle}</span>
              <span>{dayRangeText(days.start, days.end, lang)}</span>
            </div>
            {[peak.a, peak.b].map((w, row) => {
              const start = weekStart(w, year);
              const days7 = lang === "ko" ? WEEKDAYS_KO : WEEKDAYS_EN;
              return (
                <div key={w} className={`flex justify-between ${row > 0 ? "mt-[9px]" : ""}`}>
                  {Array.from({ length: 7 }).map((_, i) => {
                    const d = new Date(start);
                    d.setUTCDate(d.getUTCDate() + i);
                    const b = city.weeks[w - 1].beads[i] ?? "0";
                    return (
                      <div key={i} className="flex flex-1 flex-col items-center gap-[4px]">
                        <span className={`bead ${b === "2" ? "rain" : b === "1" ? "part" : "sun"}`} style={{ width: 26, height: 26, backgroundSize: "100% 100%, 13px 13px" }} />
                        <span className="text-[8px] font-[720] tracking-[0.07em] text-white/40">{days7[d.getUTCDay()]}</span>
                        <span className="text-[8px] font-[700] text-white/50 tnum">{d.getUTCDate()}</span>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex items-start gap-[7px] text-[11.5px] font-[560] leading-[1.45] tracking-[-0.012em] text-white/70 [word-break:keep-all]">
            <svg className="mt-[2px] shrink-0 text-[#FFC46A]" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4.5 9.5L12 5l7.5 4.5v9H4.5z" />
              <path d="M9 18.5v-4h6v4" />
            </svg>
            <span>
              <b className="font-[750] text-[#FFD79A]">{layer}</b>
              {lineRest}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onOpenWeek(peak.a)}
            className="mt-[13px] flex h-[46px] w-full items-center justify-center gap-[7px] rounded-[13px] bg-[linear-gradient(180deg,#FFC24D_0%,#F2A11C_100%)] text-[14px] font-[770] tracking-[-0.022em] text-[#3E2800] shadow-[0_10px_20px_-12px_rgba(226,146,18,.95),inset_0_1px_0_rgba(255,255,255,.45)]"
          >
            {s.best.cta}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4.5 12h14M13 6.5l5.5 5.5L13 17.5" />
            </svg>
          </button>
        </div>
      </section>

      <section className="mt-[22px]">
        <div className="px-[2px]">
          <h2 className="m-0 text-[18px] font-[770] tracking-[-0.035em]">{s.best.heading}</h2>
          <p className="m-0 mt-[5px] text-[11.5px] font-[560] tracking-[-0.012em] text-muted">{s.best.sub}</p>
        </div>

        <div className="mt-[11px] flex flex-col gap-2">
          <GuideCard
            city={city}
            lang={lang}
            kind="peak"
            title={s.best.peakTitle}
            tag={s.best.tagTop}
            win={peak}
            year={year}
            originName={originName}
            origin={origin}
            nowK={nowK}
            onOpen={onOpenWeek}
            note={s.best.notePeak(peak.sunny, 14)}
          />
          <GuideCard
            city={city}
            lang={lang}
            kind="alt"
            title={s.best.altTitle}
            tag={s.best.tagAlt}
            win={alt}
            year={year}
            originName={originName}
            origin={origin}
            nowK={nowK}
            onOpen={onOpenWeek}
            note={
              s.best.noteAlt(alt.sunny, dayLabel(fortnights(peak.a, year).start, lang), altGap)
            }
          />
          <GuideCard
            city={city}
            lang={lang}
            kind="wet"
            title={s.best.wetTitle}
            tag={s.best.tagWet}
            win={wet}
            year={year}
            originName={originName}
            origin={origin}
            nowK={nowK}
            onOpen={onOpenWeek}
            note={s.best.noteWet(
              rainPerWeek(wet.rain, lang),
              weekLabel(currentWeek, lang, nowYear),
              lang === "ko" ? `${rainOf7(nowK.rain, lang)} 비` : rainOf7(nowK.rain, lang)
            )}
          />
        </div>
        <p className="fine">{s.best.fine}</p>
      </section>

      <section className="mt-[22px]">
        <div className="mb-[10px] flex items-baseline justify-between px-[2px]">
          <h2 className="m-0 text-[18px] font-[770] tracking-[-0.035em]">{s.city.heatTitle}</h2>
          <span className="text-[11px] font-[600] text-muted2">{s.best.heatRight}</span>
        </div>
        <Heatmap
          city={city}
          lang={lang}
          year={year}
          marks={[
            { weeks: [peak.a, peak.b], kind: "peak" },
            { weeks: [alt.a, alt.b], kind: "alt" },
          ]}
          legend={{
            peak: s.best.legendPeak(dayRangeText(days.start, days.end, lang)),
            alt: s.best.legendAlt(dayRangeText(altDays.start, altDays.end, lang)),
            now: s.best.legendNow(weekLabel(currentWeek, lang, nowYear)),
          }}
          nowWeek={currentWeek}
          onSelect={onOpenWeek}
          footLeft={s.city.footNow(
            comfortState(nowK.score, lang),
            lang === "ko" ? `${rainOf7(nowK.rain, lang)} 비` : rainOf7(nowK.rain, lang)
          )}
          footRight={s.city.footBest(
            weekLabel(peak.a, lang, year),
            comfortState(city.weeks[peak.a - 1].score, lang)
          )}
        />
        <p className="fine">{s.best.fineHeat}</p>
      </section>

      <AdSlot lang={lang} />
    </>
  );
}

function GuideCard({
  city,
  lang,
  kind,
  title,
  tag,
  win,
  year,
  originName,
  origin,
  nowK,
  note,
  onOpen,
}: {
  city: City;
  lang: Lang;
  kind: "peak" | "alt" | "wet";
  title: string;
  tag: string;
  win: Win;
  year: number;
  originName: string;
  origin: OriginState;
  nowK: WeekCell;
  note: string;
  onOpen: (w: number) => void;
}) {
  const s = t(lang);
  const { unit } = useUnit();
  const days = fortnights(win.a, year);
  const o = {
    tmax: (origin.series.tmax[win.a - 1] + origin.series.tmax[win.b - 1]) / 2,
    tmin: (origin.series.tmin[win.a - 1] + origin.series.tmin[win.b - 1]) / 2,
  };
  const delta = tempDelta(win.tmax, o.tmax, unit);
  const icon = kind === "peak" ? "☀️" : kind === "alt" ? "🌤️" : "🌧️";
  const iconBg = kind === "peak" ? "bg-[#FFF3DC]" : kind === "alt" ? "bg-[#E8F5EF]" : "bg-[#EAF1F8]";
  const tagStyle =
    kind === "peak"
      ? "bg-[#FFF1D6] text-[#9A5C00]"
      : kind === "alt"
      ? "bg-[#E6F4EC] text-[#0E7A57]"
      : "bg-[#E9F0F7] text-[#3F6C93]";
  const scoreChip =
    kind === "peak"
      ? "border-amber-line bg-amber-soft text-[#9A5C00] font-[760]"
      : kind === "wet"
      ? "border-[#D3E1EE] bg-[#E9F0F7] text-[#3F6C93] font-[760]"
      : "bg-[#F5F8FC] border-[#E8EEF6] text-[#3B4859]";

  return (
    <button
      type="button"
      onClick={() => onOpen(win.a)}
      className="w-full rounded-[17px] border border-line bg-white px-[13px] pb-[11px] pt-3 text-left shadow-[0_1px_2px_rgba(13,26,45,.04),0_12px_26px_-22px_rgba(13,26,45,.35)]"
    >
      <div className="flex items-center gap-[9px]">
        <span className={`grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[11px] text-[17px] leading-none ${iconBg}`}>{icon}</span>
        <span className="min-w-0 flex-1">
          <b className="block text-[14.5px] font-[760] leading-[1.2] tracking-[-0.032em] text-ink">{title}</b>
          <span className="mt-[3px] block truncate text-[10.5px] font-[600] tracking-[-0.008em] text-muted2">
            {dayRangeText(days.start, days.end, lang)} · {weekSpanLabel(win.a, win.b, lang, year)}
          </span>
        </span>
        <span className={`inline-flex h-[19px] shrink-0 items-center rounded-[6px] px-[6px] text-[9px] font-[770] tracking-[-0.005em] ${tagStyle}`}>
          {tag}
        </span>
        <svg className="shrink-0 text-[#C6D1DE]" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4.5 12h14M13 6.5l5.5 5.5L13 17.5" />
        </svg>
      </div>

      <div className="mt-[9px] flex flex-wrap gap-1">
        <span className={`inline-flex h-[23px] items-center rounded-[7px] border px-[7px] text-[10.5px] font-[680] tracking-[-0.012em] ${scoreChip}`}>
          {comfortState(win.score, lang)} · {comfortScore(win.score, lang)}
        </span>
        <span className="inline-flex h-[23px] items-center rounded-[7px] border border-[#E8EEF6] bg-[#F5F8FC] px-[7px] text-[10.5px] font-[680] tracking-[-0.012em] text-[#3B4859]">
          {s.best.chipRain(rainPerWeek(win.rain, lang))}
        </span>
        <span className="inline-flex h-[23px] items-center rounded-[7px] border border-[#E8EEF6] bg-[#F5F8FC] px-[7px] text-[10.5px] font-[680] tracking-[-0.012em] text-[#3B4859] tnum">
          {tempValue(win.tmax, unit)}° / {tempValue(win.tmin, unit)}°
        </span>
        <span className="inline-flex h-[23px] items-center rounded-[7px] border border-[#E8EEF6] bg-[#F5F8FC] px-[7px] text-[10.5px] font-[680] tracking-[-0.012em] text-[#3B4859] tnum">
          {originName} {deltaText(delta)}
        </span>
      </div>

      <p className="m-0 mt-2 text-[11px] font-[560] leading-[1.45] tracking-[-0.012em] text-muted [word-break:keep-all]">{note}</p>
    </button>
  );
}

function AdSlot({ lang }: { lang: Lang }) {
  const s = t(lang);
  return (
    <section className="mt-[20px]">
      <div className="mb-1.5 flex items-center justify-between px-px text-[8.5px] font-[650] uppercase tracking-[0.12em] text-[#9AA6B6]">
        <span>{s.home.ad}</span>
        <span>{s.home.whyAd}</span>
      </div>
      <div className="mx-auto grid min-h-[250px] w-[300px] place-items-center rounded-[14px] border border-line bg-[#FBFCFE] text-center">
        <div className="text-[11px] font-[550] leading-[1.6] text-[#93A1B4]">
          <b className="block text-[12.5px] font-bold tracking-[0.04em] text-[#7C8CA1]">300 × 250</b>
          {s.home.adNote}
        </div>
      </div>
    </section>
  );
}
