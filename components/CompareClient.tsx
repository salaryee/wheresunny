"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { t } from "@/lib/i18n";
import { currentWeek, monthIndex, weekLabel, weekYear } from "@/lib/format";
import { gradeOf } from "@/lib/comfort";
import { rainMmShort } from "@/lib/rain";
import { compareHeadline, compareVerdict } from "@/lib/compare-verdict";
import { weekShort } from "@/lib/city-week";
import { TIMING_YEAR, monthName } from "@/lib/timing-words";
import { tempValue } from "@/lib/origin";
import { cityConclusion, type ConclusionTimelineTone } from "@/lib/conclusion";
import { compareInsights } from "@/lib/city-insights";
import { cityCopy } from "@/lib/city-copy";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { SectionDivider } from "./SectionDivider";
import { CountryFlag } from "./CountryFlag";
import { WeatherGlyph } from "./WeatherGlyph";
import { WeekSheet } from "./WeekSheet";
import { WeatherScoreSheet, WeatherScoreTrigger } from "./WeatherScoreInfo";
import { InsightNote } from "./InsightNote";
import { CityPicker } from "./CityPicker";
import { useUnit } from "./UnitProvider";
import { canNativeShare, shareLink } from "./share";
import { readFromParam } from "./visit";
import { useMounted } from "./use-mounted";
import { trackGaEvent } from "@/lib/ga";
import type { City, Lang } from "@/lib/types";

/**
 * Two cities, one week — toss-flat v2 (2026-12-23).
 *
 * Same URL-as-state and same data as before (`/compare/[pair]/w[week]`, `?from=`
 * rides along), in the same single 680 px white column as the home (v7) and the
 * city screen (v3): one `#F2F4F6` band separates the sections, amber `#F59E0B` is
 * the only accent, no grey canvas, no shadowed boxes, no gradient.
 *
 *   1. header controls — flat `도시 A ⇄ 도시 B` selectors + the gold week chip
 *   2. 3-second answer — 3 px amber left bar, one-line headline (`방콕이 비가 훨씬
 *      적어요`), one fact line (`주당 비 0.6일 vs 4.8일 · 낮 35° vs 28°`, the better
 *      figure in ink), the loser's better window as a quiet line
 *   3. at a glance — the five facts as three-animated graphs, two cities side by
 *      side: 52-week mini timelines (gold best · grey ordinary · blue rainy + ▼
 *      this week), rainy days + 7 day dots, day/night range on the fixed −20…45 °C
 *      axis, trip comfort gauge. A week change slides the markers, dots, temperature
 *      bars and gauges in place (350 ms ease-out, off under reduced motion)
 *   4. the 52-week line chart on flat white
 *   5. one thin soft-gold share row (copy / share button + a one-line preview)
 *   6. full-bleed `#F2F4F6` footer
 *
 * Every visible text is at least 12 px (the chart's axis figures included).
 */

const COLOR_A = "#C2721A";
const COLOR_B = "#1D6FD0";

/** the year timeline's three tones — same colours as CityConclusionCard */
const TONE_BG: Record<ConclusionTimelineTone, string> = {
  best: "#F59E0B",
  mid: "#E5E8EB",
  wet: "#60A5FA",
};

/** fixed temperature axis (°C) — same as WeekPanel, so a bar never leaves its track */
const AXIS_LO = -20;
const AXIS_HI = 45;
const RAIN_ON = "#3B82F6";
const RAIN_OFF = "#E5E8EB";
const TRACK = "#F2F4F6";
const TEMP_GRADIENT = "linear-gradient(90deg, #60A5FA 0%, #F59E0B 100%)";

function pctOnAxis(temp: number): number {
  return ((Math.max(AXIS_LO, Math.min(AXIS_HI, temp)) - AXIS_LO) / (AXIS_HI - AXIS_LO)) * 100;
}

/** comfort score colour: 75+ mint, 55–74 gold, below orange (same as WeekPanel) */
function comfortColor(score: number): string {
  if (score >= 75) return "#12B76A";
  if (score >= 55) return "#F59E0B";
  return "#D97706";
}

/** one decimal, the way the weekly cells read: 0.6 · 4.8 */
function n1(x: number): string {
  const v = Math.round(x * 10) / 10;
  return v === 0 ? "0" : v.toFixed(1);
}

/** where June starts on the same 52-week axis the weeks are numbered on */
function junePctOf(city: City): number {
  const w = city.weeks.find((k) => monthIndex(k.w, TIMING_YEAR) === 5)?.w ?? 23;
  return ((w - 0.5) / 52) * 100;
}

/**
 * The 52-week chart: rainy days on the left axis, daytime highs on the right one.
 *
 * It is drawn in CSS pixels, not in a fixed 720-unit viewBox, so the month names and
 * axis figures keep their 12 px on a 328 px phone card instead of shrinking to six.
 * The two panels—rain above, temperature below—each name themselves in a left-aligned
 * 12 px label right above their own lines (rain solid · temperature dashed), so the
 * temperature lines can never read as values below a rain zero.
 */
function YearCompareChart({ a, b, week, lang }: { a: City; b: City; week: number; lang: Lang }) {
  const s = t(lang);
  const c = s.compare;
  const { unit } = useUnit();
  const nameA = lang === "ko" ? a.ko : a.en;
  const nameB = lang === "ko" ? b.ko : b.en;

  const boxRef = useRef<HTMLDivElement>(null);
  const [cssW, setCssW] = useState(680);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const read = () => setCssW(el.clientWidth || 680);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const W = Math.max(280, Math.round(cssW));
  const narrow = W < 520;
  const H = narrow ? 286 : 318;
  const padL = 28;
  const padR = 40;
  const padT = 24; // room for the rain panel's own label above the 7 tick
  const padB = 32;
  const gap = 30; // whitespace between the rain panel and the temperature panel's label
  const plotH = H - padT - padB;
  const rainH = Math.round((plotH - gap) * 0.6);
  const tempH = plotH - gap - rainH;
  const tempTop = padT + rainH + gap;
  const bandY = padT + rainH;
  const axis = { fontSize: 12, fontWeight: 700, fill: "#64748B" } as const;

  // the temperature panel scales to the two cities, not to a fixed 0–40, so twenty
  // degrees between them is a visible gap rather than two flat lines at the floor
  const temps = [...a.weeks, ...b.weeks].map((k) => k.tmax);
  const loC = Math.min(...temps) - 2;
  const hiC = Math.max(...temps) + 2;
  // the scale lives in the unit the reader chose, so °F ticks are round numbers too
  const toUnit = (v: number) => (unit === "c" ? v : v * 1.8 + 32);
  const loU = toUnit(loC);
  const hiU = toUnit(hiC);
  const steps = unit === "c" ? [10, 5, 4, 2] : [20, 10, 5];
  const maxTicks = narrow ? 4 : 5;
  // the sparsest step that still puts two round figures in the panel; a pair 40° apart
  // keeps its five tens rather than a wall of twos
  let step = 0;
  for (const st of steps) {
    const n = Math.floor(hiU / st) - Math.ceil(loU / st) + 1;
    if (n >= 2 && n <= maxTicks) {
      step = st;
      break;
    }
    if (!step && n >= 2) step = st;
  }
  if (!step) step = steps[steps.length - 1];
  const ticks: number[] = [];
  for (let i = Math.ceil(loU / step); i * step <= hiU + 1e-9; i += 1) ticks.push(i * step);

  const x = (w: number) => padL + ((w - 1) / 51) * (W - padL - padR);
  const rainY = (r: number) => padT + (1 - Math.min(7, Math.max(0, r)) / 7) * rainH;
  const tempY = (u: number) => tempTop + (1 - (Math.min(hiU, Math.max(loU, u)) - loU) / (hiU - loU)) * tempH;

  const line = (pick: (i: number) => number, y: (v: number) => number) =>
    Array.from({ length: 52 }, (_, i) => `${i === 0 ? "M" : "L"}${x(i + 1).toFixed(1)},${y(pick(i)).toFixed(1)}`).join(" ");

  const rainA = line((i) => a.weeks[i].rain, rainY);
  const rainB = line((i) => b.weeks[i].rain, rainY);
  const tempA = line((i) => toUnit(a.weeks[i].tmax), tempY);
  const tempB = line((i) => toUnit(b.weeks[i].tmax), tempY);

  // one tick per month, at the week its first day falls in
  const months = Array.from({ length: 12 }, (_, m) => {
    const w = Array.from({ length: 52 }, (_, i) => i + 1).find((w) => monthIndex(w, weekYear(w)) === m);
    return w;
  }).filter((v): v is number => typeof v === "number");

  return (
    <div ref={boxRef}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-t12 font-bold tracking-[-0.01em] text-[#475569]">
        <span className="inline-flex items-center gap-[5px]">
          <i className="block h-[3px] w-[14px] rounded-full" style={{ background: COLOR_A }} />
          {nameA}
        </span>
        <span className="inline-flex items-center gap-[5px]">
          <i className="block h-[3px] w-[14px] rounded-full" style={{ background: COLOR_B }} />
          {nameB}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-[6px] block h-auto w-full"
        style={{ aspectRatio: `${W} / ${H}` }}
        role="img"
        aria-label={`${c.chartTitle}: ${nameA} ${c.chartRain} · ${c.chartTemp} / ${nameB} ${c.chartRain} · ${c.chartTemp}`}
      >
        {/* month bands, so the eye can find a season without counting weeks */}
        {months.map((w, i) => (
          <g key={w}>
            <line x1={x(w)} x2={x(w)} y1={padT} y2={tempTop + tempH} stroke="#EDF1F7" strokeWidth={1} />
            {i % 2 === 0 ? (
              <text x={x(w) + 3} y={H - padB + 15} {...axis}>
                {lang === "ko" ? `${i + 1}월` : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][i]}
              </text>
            ) : null}
          </g>
        ))}

        {/* the selected week, drawn under the lines */}
        <rect x={x(week) - 3} y={padT} width={6} height={tempH + (tempTop - padT)} fill="#0F1728" opacity={0.06} rx={2} />
        <line x1={x(week)} x2={x(week)} y1={padT} y2={tempTop + tempH} stroke="#0F1728" strokeWidth={1.4} strokeDasharray="3 3" opacity={0.5} />

        {/* rain ends at 0 here; the temperature panel below carries its own label */}
        <line x1={padL} x2={W - padR} y1={bandY} y2={bandY} stroke="#DCE4EE" strokeWidth={1} />

        {/* each graph names itself, left-aligned, right above its own lines */}
        <text x={0} y={12} {...axis} fill="#64748B">
          {lang === "ko" ? "주당 비 오는 날 (실선)" : "Rainy days / wk (solid)"}
        </text>
        <text x={0} y={tempTop - 9} {...axis} fill="#64748B">
          {lang === "ko" ? `낮 기온 °${unit.toUpperCase()} (점선)` : `Daytime high °${unit.toUpperCase()} (dashed)`}
        </text>

        {/* left axis: rainy days */}
        <text x={padL - 6} y={padT + 10} {...axis} fill="#64748B" textAnchor="end">
          7
        </text>
        <text x={padL - 6} y={bandY + 4} {...axis} fill="#64748B" textAnchor="end">
          0
        </text>

        {/* right axis: the real daytime-high scale of these two cities */}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={W - padR} x2={W - padR + 4} y1={tempY(t)} y2={tempY(t)} stroke="#C9D3DF" strokeWidth={1} />
            <text x={W - padR + 7} y={tempY(t) + 4} {...axis} textAnchor="start">
              {Math.round(t)}°
            </text>
          </g>
        ))}

        <path d={tempA} fill="none" stroke={COLOR_A} strokeWidth={1.7} strokeDasharray="4 4" opacity={0.75} />
        <path d={tempB} fill="none" stroke={COLOR_B} strokeWidth={1.7} strokeDasharray="4 4" opacity={0.75} />
        <path d={rainA} fill="none" stroke={COLOR_A} strokeWidth={2.4} strokeLinecap="round" />
        <path d={rainB} fill="none" stroke={COLOR_B} strokeWidth={2.4} strokeLinecap="round" />

        <circle cx={x(week)} cy={rainY(a.weeks[week - 1].rain)} r={3.6} fill={COLOR_A} stroke="#fff" strokeWidth={1.6} />
        <circle cx={x(week)} cy={rainY(b.weeks[week - 1].rain)} r={3.6} fill={COLOR_B} stroke="#fff" strokeWidth={1.6} />
      </svg>
    </div>
  );
}

export function CompareClient({
  a,
  b,
  week: initialWeek,
  lang,
  deep,
}: {
  a: City;
  b: City;
  week: number;
  lang: Lang;
  /** Phase 2 SSR deep body for the 16 protected pairs on their canonical week */
  deep?: React.ReactNode;
}) {
  const s = t(lang);
  const c = s.compare;
  const cc = cityCopy(lang);
  const ko = lang === "ko";
  const router = useRouter();
  const { unit } = useUnit();
  const [week, setWeek] = useState(initialWeek);
  const [weekSheet, setWeekSheet] = useState(false);
  const [scoreInfo, setScoreInfo] = useState(false);
  const [picker, setPicker] = useState<"a" | "b" | null>(null);
  const year = weekYear(week);
  const base = ko ? "/ko" : "";
  const ka = a.weeks[week - 1];
  const kb = b.weeks[week - 1];
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [from, setFrom] = useState("");
  // the back link is a clean URL in SSR HTML; the week and departure ride along after mount
  const mounted = useMounted();

  const nameA = ko ? a.ko : a.en;
  const nameB = ko ? b.ko : b.en;
  const countryA = ko ? a.countryKo : a.countryEn;
  const countryB = ko ? b.countryKo : b.countryEn;
  const label = weekLabel(week, lang, year);

  // the departure rides in the address bar, never in storage
  useEffect(() => {
    const named = readFromParam();
    if (named) setFrom(named);
  }, []);
  const qs = from ? `?from=${from}` : "";

  // a server render with a new week (a link, the browser's back) wins over the local one
  useEffect(() => {
    setWeek(initialWeek);
  }, [initialWeek]);

  /** a different pair is a new render: the server sends that pair's 52 weeks */
  const goPair = (slugA: string, slugB: string) => {
    router.push(`${base}/compare/${slugA}-vs-${slugB}/w${week}${qs}`);
  };

  /**
   * A week change stays on this screen: every city already carries all 52 weeks, so
   * the bars, dots and gauges re-render in place and slide with their 350 ms
   * transitions (a `router.push` to `/w7` remounts the dynamic segment and the
   * transitions would never run). The address bar still names the week, so a copied
   * URL opens the same one — the same pattern the city screen uses for its week rows.
   */
  const changeWeek = (w: number) => {
    if (w === week) return;
    setWeek(w);
    trackGaEvent("compare_week_change", { cities: `${a.slug},${b.slug}`, week_from: week, week_to: w, lang });
    try {
      const url = new URL(window.location.href);
      url.pathname = url.pathname.replace(/\/w\d+\/?$/, `/w${w}`);
      window.history.replaceState(null, "", url.toString());
    } catch {
      /* an address bar the browser will not let us edit keeps the old URL */
    }
  };

  /** the sentence that decides the week — computed in this render, so the SSR HTML carries it */
  const verdict = compareVerdict(a, b, week, lang, year);
  const headline = useMemo(() => compareHeadline(a, b, week, lang, year), [a, b, week, lang, year]);

  const picked: City | null = verdict.winner === "a" ? a : verdict.winner === "b" ? b : null;

  /** the year's shape for each city — gold best window, grey ordinary, blue rainy week */
  const conclA = useMemo(() => cityConclusion(a, lang), [a, lang]);
  const conclB = useMemo(() => cityConclusion(b, lang), [b, lang]);

  /** '실질 판단 근거' — 이 주의 트레이드오프와 두 도시의 최적기 차이 (조건 충족 시에만) */
  const compareLines = useMemo(() => compareInsights(a, b, week, lang, unit), [a, b, week, lang, unit]);

  // the same-week figures, formatted once in the reader's unit
  const rA = n1(ka.rain);
  const rB = n1(kb.rain);
  const hiA = tempValue(ka.tmax, unit);
  const hiB = tempValue(kb.tmax, unit);
  const loA = tempValue(ka.tmin, unit);
  const loB = tempValue(kb.tmin, unit);
  // which side wins each row — the better figure is set in ink, the other stays quiet
  const rainBetter: "a" | "b" | null = ka.rain < kb.rain ? "a" : kb.rain < ka.rain ? "b" : null;
  const tempBetter: "a" | "b" | null =
    Math.abs(ka.tmax - 22) < Math.abs(kb.tmax - 22) ? "a" : Math.abs(kb.tmax - 22) < Math.abs(ka.tmax - 22) ? "b" : null;
  const comfortBetter: "a" | "b" | null = ka.score > kb.score ? "a" : kb.score > ka.score ? "b" : null;

  useEffect(() => {
    setSharing(canNativeShare());
  }, []);

  useEffect(() => {
    document.title = `${nameA} ${c.vs} ${nameB} · ${label} · WhereSunny`;
  }, [nameA, nameB, label, c.vs]);

  useEffect(() => {
    trackGaEvent("compare_cities", { cities: `${a.slug},${b.slug}`, lang });
  }, [a.slug, b.slug, lang]);

  const shareUrl = `https://wheresunny.app/${ko ? "ko/" : ""}compare/${a.slug}-vs-${b.slug}/w${week}`;

  const shareText = () => {
    const gradeA = gradeOf(ka.rain, ka.mm, ka.tmax);
    const gradeB = gradeOf(kb.rain, kb.mm, kb.tmax);
    // the same sentence the card shows, so what is sent and what is read agree
    const head = headline;
    if (ko) {
      return [
        head,
        `${nameA} 주당 비 ${rainMmShort(ka.rain, ka.mm, lang)} · ${gradeA.emoji} ${gradeA.ko}`,
        `${nameB} 주당 비 ${rainMmShort(kb.rain, kb.mm, lang)} · ${gradeB.emoji} ${gradeB.ko}`,
        shareUrl,
      ].join("\n");
    }
    return [
      head,
      `${nameA} — ${rainMmShort(ka.rain, ka.mm, lang)} a week · ${gradeA.en}`,
      `${nameB} — ${rainMmShort(kb.rain, kb.mm, lang)} a week · ${gradeB.en}`,
      shareUrl,
    ].join("\n");
  };

  // NBSP keeps the figure pair ('2.2 vs Marseille 1.3') on one line; the card lets the rest wrap
  const preview = ko
    ? `${headline} · ${nameA} ${rA}일\u00A0vs\u00A0${nameB}\u00A0${rB}일`
    : `${headline} · ${nameA} ${rA}\u00A0vs\u00A0${nameB}\u00A0${rB} rainy days`;

  const onShare = async () => {
    const outcome = await shareLink({
      title: `${nameA} ${c.vs} ${nameB} · ${label} · WhereSunny`,
      text: shareText(),
      url: shareUrl,
    });
    trackGaEvent("share", {
      method: canNativeShare() ? "native" : "clipboard",
      content_type: "compare",
      item_id: `${a.slug}-vs-${b.slug}`,
      lang,
      result: outcome,
    });
    if (outcome === "copied") {
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    }
  };

  const markerPct = ((Math.min(52, Math.max(1, week)) - 0.5) / 52) * 100;
  const strong = "font-extrabold text-[#0F1728]";
  const weak = "font-semibold text-[#334155]";

  const rowLabel =
    "w-[84px] shrink-0 pr-[4px] text-t12 font-extrabold leading-[1.3] tracking-[-0.01em] text-[#5A6678] [word-break:keep-all] sm:w-[140px] sm:text-[13px]";
  const cellA = "min-w-0 flex-1 px-[6px] text-center";
  const cellB = "min-w-0 flex-1 border-l border-[#F2F4F6] px-[6px] text-center";

  const sides = [
    { side: "a" as const, city: a, k: ka, concl: conclA, name: nameA, country: countryA, r: rA, hi: hiA, lo: loA },
    { side: "b" as const, city: b, k: kb, concl: conclB, name: nameB, country: countryB, r: rB, hi: hiB, lo: loB },
  ];

  const cityButton = (side: "a" | "b") => {
    const city = side === "a" ? a : b;
    const name = side === "a" ? nameA : nameB;
    const country = side === "a" ? countryA : countryB;
    return (
      <button
        type="button"
        onClick={() => setPicker(side)}
        aria-label={`${side === "a" ? c.cityA : c.cityB}: ${name}`}
        className="flex min-h-[56px] w-full min-w-0 items-center gap-[7px] rounded-control bg-[#F2F4F6] px-[10px] py-[8px] text-left transition-colors hover:bg-[#E9ECEF] active:bg-[#E5E8EB] sm:px-[12px]"
      >
        <CountryFlag cc={city.cc} className="shrink-0 text-[18px] leading-none" />
        <span className="min-w-0 flex-1">
          {/* no truncate: a long name (Belize · San Pedro, 벨리즈 산페드로) wraps inside the
              picker at 360 px instead of clipping — ellipsis hides which city is selected */}
          <span className="block text-t14 font-extrabold leading-[1.2] tracking-[-0.03em] text-[#0F1728] [word-break:keep-all]">
            {name}
          </span>
          <span className="block text-t12 font-semibold leading-[1.25] tracking-[-0.01em] text-[#64748B] [word-break:keep-all]">
            {country}
          </span>
        </span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
          <path d="M5.5 9.5 12 16l6.5-6.5" stroke="#64748B" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    );
  };

  return (
    <div className="home-bg min-h-screen">
      <div className="mx-auto w-full max-w-[680px] px-4 pb-8 sm:px-6">
        <SiteHeader lang={lang} wide />

        {/* ------------------------------------------------------------ 1. header + controls */}
        <div className="mt-[4px] flex items-center gap-[2px]">
          <Link
            href={mounted ? `${base}/city/${a.slug}?w=${week}${from ? `&from=${from}` : ""}` : `${base}/city/${a.slug}`}
            aria-label={ko ? "뒤로" : "Back"}
            className="-ml-[10px] grid h-[44px] w-[40px] shrink-0 place-items-center text-[#0F1728]"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M14.5 5.5 8 12l6.5 6.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
          <h1 className="m-0 min-w-0 flex-1 text-t22 font-extrabold leading-[1.2] tracking-[-0.04em] text-[#0F1728] [word-break:keep-all] sm:text-hero">
            <CountryFlag cc={a.cc} className="mr-[5px]" />
            {nameA} <span className="font-semibold text-[#64748B]">{c.vs}</span>{" "}
            <CountryFlag cc={b.cc} className="mr-[5px]" />
            {nameB}
          </h1>
        </div>

        {/* the controls: two flat city selectors, the swap, the week chip */}
        <div className="mt-[12px] grid grid-cols-[1fr_auto_1fr] items-stretch gap-[6px] sm:gap-2">
          {cityButton("a")}
          <button
            type="button"
            onClick={() => goPair(b.slug, a.slug)}
            aria-label={c.swap}
            title={c.swap}
            className="grid h-[44px] w-[44px] shrink-0 place-items-center self-center rounded-full border border-[#E5E8EB] bg-white text-[#0F1728] transition-colors active:bg-[#F2F4F6]"
          >
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 8h13m0 0-3.4-3.4M17 8l-3.4 3.4M20 16H7m0 0 3.4-3.4M7 16l3.4 3.4" />
            </svg>
          </button>
          {cityButton("b")}
        </div>

        <div className="mt-[8px]">
          <button
            type="button"
            data-cmp-week
            onClick={() => setWeekSheet(true)}
            aria-label={`${c.weekPick}: ${weekShort(week, lang, year)}`}
            className="inline-flex h-[40px] items-center gap-[6px] rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-[14px] text-t14 font-extrabold tracking-[-0.02em] text-[#B45309] transition-colors active:bg-[#FEF3C7]"
          >
            <span className="tnum">{weekShort(week, lang, year)}</span>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M5.5 9.5 12 16l6.5-6.5" stroke="#B45309" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>

        {/* ------------------------------------------------------------ 2. the 3-second answer */}
        <section
          data-cmp-conclusion
          aria-label={c.sub}
          className="mt-[14px]"
        >
          <span data-cmp-tag className="block text-t12 font-extrabold leading-none text-[#B45309]">
            {c.sameWeek(label)}
          </span>
          <h2
            data-cmp-headline
            className="m-0 mt-[6px] text-t22 font-extrabold leading-[1.25] tracking-[-0.03em] text-[#0F1728] [word-break:keep-all]"
          >
            {headline}
          </h2>
          <p
            data-cmp-fact
            className="m-0 mt-[6px] text-t14 font-semibold leading-[1.45] tracking-[-0.01em] text-[#475569] tnum [word-break:keep-all]"
          >
            {ko ? "주당 비 " : ""}
            <b className={rainBetter === "a" ? strong : weak}>
              {rA}
              {ko ? "일" : ""}
            </b>
            <span className="font-semibold text-[#94A3B8]">{" vs "}</span>
            <b className={rainBetter === "b" ? strong : weak}>
              {rB}
              {ko ? "일" : ""}
            </b>
            <span>{ko ? " · 낮 " : " rainy days/wk · high "}</span>
            <b className={tempBetter === "a" ? strong : weak}>{hiA}°</b>
            <span className="font-semibold text-[#94A3B8]">{" vs "}</span>
            <b className={tempBetter === "b" ? strong : weak}>{hiB}°</b>
          </p>
          {verdict.alt ? (
            <p className="m-0 mt-[5px] text-t12 font-semibold leading-[1.45] tracking-[-0.01em] text-[#64748B] [word-break:keep-all]">
              {verdict.alt}
            </p>
          ) : null}
        </section>

        <SectionDivider className="mt-[16px]" />

        {/* ------------------------------------------------------------ 3. at a glance */}
        <section aria-label={c.glanceTitle} className="pt-[16px]">
          <h2 className="m-0 text-t18 font-extrabold leading-[1.3] tracking-[-0.03em] text-[#0F1728]">{c.glanceTitle}</h2>

          <div data-cmp-table className="mt-[8px] border-t border-[#E5E8EB]">
            {/* city header — the verdict's winner in amber */}
            <div className="flex items-start border-b border-[#F2F4F6] pb-[10px] pt-[12px]">
              <div className="w-[84px] shrink-0 sm:w-[140px]" />
              {sides.map(({ side, city, name, country }) => (
                <div key={side} className={side === "a" ? cellA : cellB}>
                  <div
                    className={`text-t14 font-extrabold leading-[1.25] tracking-[-0.03em] [word-break:keep-all] ${
                      verdict.winner === side ? "text-[#B45309]" : "text-[#0F1728]"
                    }`}
                  >
                    <CountryFlag cc={city.cc} className="mr-[4px]" />
                    {name}
                    {verdict.winner === side ? (
                      <span className="ml-[4px] inline-block rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-[6px] py-[1px] align-[1px] text-t12 font-bold leading-[1.25] text-[#B45309]">
                        {c.winner}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-[2px] text-t12 font-semibold leading-[1.25] text-[#64748B] [word-break:keep-all]">{country}</div>
                </div>
              ))}
            </div>

            {/* row 1 — the year as two 52-week mini timelines + ▼ this week */}
            <div className="flex items-center border-b border-[#F2F4F6] py-[12px]">
              <div className={rowLabel}>
                {c.rowTimeline.split(" · ").map((part, i) => (
                  <span key={i} className="block">
                    {i === 0 ? part : `· ${part}`}
                  </span>
                ))}
              </div>
              {sides.map(({ side, city, concl }) => (
                <div key={side} className={side === "a" ? cellA : cellB}>
                  <div data-cmp-timeline={side} role="img" aria-label={cc.timelineAria(concl.span)}>
                    <div className="relative h-[9px]" aria-hidden="true">
                      <span
                        data-cmp-marker={side}
                        data-week={week}
                        className="absolute top-0 -translate-x-1/2 transition-[left] duration-[350ms] ease-out motion-reduce:transition-none"
                        style={{ left: `${markerPct}%` }}
                      >
                        <svg width="10" height="8" viewBox="0 0 10 8" fill="none" aria-hidden="true" focusable="false" className="block">
                          <path d="M0.5 0.5h9L5 7.5 0.5 0.5Z" fill="#0F1728" />
                        </svg>
                      </span>
                    </div>
                    <div data-cmp-bar={side} className="flex h-[10px] w-full overflow-hidden rounded-full bg-[#E5E8EB]">
                      {concl.timeline.map((tone, i) => (
                        <span
                          key={i}
                          data-cmp-cell
                          data-tone={tone}
                          className="h-full min-w-0 flex-1"
                          style={{ backgroundColor: TONE_BG[tone] }}
                        />
                      ))}
                    </div>
                    <div
                      aria-hidden="true"
                      className="relative mt-[4px] h-[12px] text-t12 font-semibold leading-none text-[#64748B] tnum"
                    >
                      <span className="absolute left-0 top-0">{monthName(0, lang)}</span>
                      <span className="absolute top-0 -translate-x-1/2" style={{ left: `${junePctOf(city)}%` }}>
                        {monthName(5, lang)}
                      </span>
                      <span className="absolute right-0 top-0">{monthName(11, lang)}</span>
                    </div>
                  </div>
                  <div className="mt-[4px] text-center text-t12 font-semibold leading-[1.3] text-[#475569] tnum [word-break:keep-all]">
                    {concl.span}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-[12px] gap-y-[2px] border-b border-[#F2F4F6] pb-[12px] pl-[84px] pt-[2px] text-t12 font-semibold leading-none text-[#475569] sm:pl-[140px]">
              {(["best", "mid", "wet"] as const).map((tone) => (
                <span key={tone} className="inline-flex items-center gap-[5px]">
                  <i aria-hidden="true" className="inline-block h-[8px] w-[8px] rounded-full" style={{ backgroundColor: TONE_BG[tone] }} />
                  {cc.timelineLegend[tone]}
                </span>
              ))}
            </div>

            {/* row 2 — rainy days this week + 7 day dots */}
            <div className="flex items-center border-b border-[#F2F4F6] py-[12px]">
              <div className={rowLabel}>{c.rowWeekRain}</div>
              {sides.map(({ side, k, r }) => {
                const filled = Math.min(7, Math.max(0, Math.round(k.rain)));
                return (
                  <div key={side} className={side === "a" ? cellA : cellB}>
                    <div
                      data-cmp-rain={side}
                      className={`text-t16 leading-[1.15] tnum sm:text-t18 ${rainBetter === side ? strong : weak}`}
                    >
                      {r}
                      {ko ? "일" : " days"}
                    </div>
                    <div data-cmp-dots={side} aria-hidden="true" className="mt-[7px] flex h-[10px] items-center justify-center gap-[3px]">
                      {Array.from({ length: 7 }, (_, i) => {
                        const on = i < filled;
                        return (
                          <span
                            key={i}
                            data-cmp-dot={on ? "on" : "off"}
                            className="inline-block h-[9px] w-[9px] shrink-0 rounded-full transition-[background-color,transform] duration-[350ms] ease-out motion-reduce:transition-none"
                            style={{ backgroundColor: on ? RAIN_ON : RAIN_OFF, transform: on ? "scale(1)" : "scale(0.8)" }}
                          />
                        );
                      })}
                    </div>
                    <div className="mt-[5px] text-t12 font-semibold leading-[1.3] text-[#64748B] tnum">{Math.round(k.mm)}mm</div>
                  </div>
                );
              })}
            </div>

            {/* row 3 — day / night temperature on the fixed −20…45 °C axis */}
            <div className="flex items-center border-b border-[#F2F4F6] py-[12px]">
              <div className={rowLabel}>{c.rowWeekTemp}</div>
              {sides.map(({ side, k, hi, lo }) => {
                const tempLeft = pctOnAxis(k.tmin);
                const tempWidth = Math.max(0, pctOnAxis(k.tmax) - tempLeft);
                return (
                  <div key={side} className={side === "a" ? cellA : cellB}>
                    <div
                      data-cmp-temp={side}
                      className={`text-t16 leading-[1.2] tnum sm:text-t18 ${tempBetter === side ? strong : weak}`}
                    >
                      <span className="whitespace-nowrap">
                        {ko ? "낮 " : ""}
                        {hi}° /
                      </span>{" "}
                      <span className="whitespace-nowrap">
                        {ko ? "밤 " : ""}
                        {lo}°
                      </span>
                    </div>
                    {k.tmax < 10 ? (
                      <span className="mt-[3px] inline-flex items-center justify-center gap-[3px] text-t12 font-bold text-[#2C5F94]">
                        <WeatherGlyph tone="cold" size={12} />
                        {c.cold}
                      </span>
                    ) : null}
                    <div data-cmp-temp-track={side} aria-hidden="true" className="mt-[7px] px-[2px]">
                      <div className="relative h-[8px] w-full overflow-hidden rounded-full" style={{ backgroundColor: TRACK }}>
                        <span
                          data-cmp-temp-bar={side}
                          className="absolute top-0 h-full rounded-full transition-[left,width] duration-[350ms] ease-out motion-reduce:transition-none"
                          style={{ left: `${tempLeft}%`, width: `${tempWidth}%`, minWidth: 8, background: TEMP_GRADIENT }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* row 4 — weather score gauge (`날씨 점수 ⓘ` opens the formula sheet) */}
            <div className="flex items-center py-[12px]">
              <div className={`${rowLabel} flex items-center`}>
                <WeatherScoreTrigger lang={lang} wrap onOpen={() => setScoreInfo(true)} />
              </div>
              {sides.map(({ side, k }) => {
                const scorePct = Math.max(0, Math.min(100, k.score));
                return (
                  <div key={side} className={side === "a" ? cellA : cellB}>
                    <div
                      data-cmp-comfort={side}
                      className={`text-t16 leading-[1.15] tnum sm:text-t18 ${comfortBetter === side ? strong : weak}`}
                    >
                      {cc.scoreOf(Math.round(k.score))}
                      <span className="ml-[2px] text-t12 font-bold text-[#64748B]">{cc.scoreMax}</span>
                    </div>
                    <div data-cmp-comfort-track={side} aria-hidden="true" className="mt-[7px] px-[2px]">
                      <div className="relative h-[8px] w-full overflow-hidden rounded-full" style={{ backgroundColor: TRACK }}>
                        <span
                          data-cmp-comfort-bar={side}
                          className="absolute left-0 top-0 h-full rounded-full transition-[width] duration-[350ms] ease-out motion-reduce:transition-none"
                          style={{ width: `${scorePct}%`, backgroundColor: comfortColor(k.score) }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="mt-[12px] flex gap-[6px] text-t12 font-medium leading-[1.5] text-[#64748B]">
            <svg className="mt-[2px] shrink-0" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v5.5M12 7.6v.6" strokeLinecap="round" />
            </svg>
            <span>{c.insight(nameA, conclA.span, nameB, conclB.span)}</span>
          </p>
        </section>

        <SectionDivider className="mt-[16px]" />

        {/* ------------------------------------------------------------ 4. 52-week chart */}
        <section aria-label={c.chartTitle} className="pt-[16px]">
          <h2 className="m-0 text-t18 font-extrabold leading-[1.3] tracking-[-0.03em] text-[#0F1728]">{c.chartTitle}</h2>
          <p className="m-0 mt-[3px] text-t12 font-semibold leading-[1.45] text-[#475569]">{c.chartSub}</p>
          <div className="mt-[8px]">
            <YearCompareChart a={a} b={b} week={week} lang={lang} />
          </div>
        </section>

        {/* 52주 그래프 아래 · 공유 카드 위 — 조건이 맞을 때만 1~2문장 */}
        <InsightNote lines={compareLines} lang={lang} scope="compare" className="mt-[12px]" />

        <SectionDivider className="mt-[16px]" />

        {/* ------------------------------------------------------------ 5. one thin share row */}
        <section
          data-cmp-share
          aria-label={c.share}
          className="mt-[16px] rounded-control border border-[#F5E6B8] bg-[#FFF9EC] px-[14px] py-[12px]"
        >
          <div className="flex flex-wrap items-center justify-between gap-x-[8px] gap-y-[6px]">
            <b className="min-w-0 text-t14 font-extrabold leading-[1.3] text-[#0F1728] [word-break:keep-all]">{c.share}</b>
            <button
              type="button"
              onClick={onShare}
              className="inline-flex h-[40px] shrink-0 items-center justify-center gap-[5px] whitespace-nowrap rounded-full border border-[#F5E6B8] bg-white px-[14px] text-t14 font-extrabold text-[#B45309] transition-colors active:bg-[#FEF3C7]"
            >
              {sharing ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 15.5V4.5M8 8.2l4-3.7 4 3.7M5.5 14v5.5h13V14" />
                </svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" />
                  <path d="M15.5 8.5v-2a2.5 2.5 0 0 0-2.5-2.5H6.5A2.5 2.5 0 0 0 4 6.5V13a2.5 2.5 0 0 0 2.5 2.5h2" />
                </svg>
              )}
              {copied ? c.linkCopied : sharing ? c.linkShare : c.linkCopy}
            </button>
          </div>
          <p
            data-share-preview
            title={preview}
            className="m-0 mt-[6px] text-pretty text-t12 font-semibold leading-[1.35] text-[#8A6413] tnum [word-break:keep-all]"
          >
            {preview}
          </p>
        </section>

        {deep && week === initialWeek ? (
          <>
            <SectionDivider className="mt-[16px]" />
            {deep}
          </>
        ) : null}
      </div>

      <SiteFooter lang={lang} column="max-w-[680px]" />

      <WeekSheet
        open={weekSheet}
        onClose={() => setWeekSheet(false)}
        lang={lang}
        year={year}
        value={week}
        current={currentWeek()}
        cells={a.weeks}
        note={ko ? `${nameA} 날씨 기준` : `${nameA}'s weather`}
        onPick={(w) => changeWeek(w)}
      />

      <WeatherScoreSheet open={scoreInfo} onClose={() => setScoreInfo(false)} lang={lang} />

      <CityPicker
        open={picker !== null}
        onClose={() => setPicker(null)}
        lang={lang}
        title={c.pickTitle}
        exclude={picker === "a" ? b.slug : a.slug}
        onPick={(slug) => {
          const side = picker;
          setPicker(null);
          if (side === "a") goPair(slug, b.slug);
          else goPair(a.slug, slug);
        }}
      />
    </div>
  );
}
