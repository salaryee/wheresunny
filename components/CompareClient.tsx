"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { t } from "@/lib/i18n";
import { currentWeek, monthIndex, weekLabel, weekYear } from "@/lib/format";
import { weekName } from "@/lib/v3";
import { gradeOf } from "@/lib/comfort";
import { rainMmShort } from "@/lib/rain";
import { compareVerdict } from "@/lib/compare-verdict";
import { timingOf } from "@/lib/timing";
import { rainDaysText, runLabel } from "@/lib/timing-words";
import { tempValue } from "@/lib/origin";
import { Trophy } from "./primitives";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { CountryFlag } from "./CountryFlag";
import { WeatherGlyph } from "./WeatherGlyph";
import { WeekSheet } from "./WeekSheet";
import { CityPicker } from "./CityPicker";
import { UnitToggle } from "./Toggles";
import { useUnit } from "./UnitProvider";
import { canNativeShare, shareLink } from "./share";
import { readFromParam } from "./visit";
import { useMounted } from "./use-mounted";
import { trackGaEvent } from "@/lib/ga";
import type { City, Lang } from "@/lib/types";

/**
 * Two cities, one week — the screen a reader lands on from a shared link or a picker.
 *
 * The URL is the state: the pair and the week live in `/compare/[pair]/w[week]`, so
 * changing either (a city selector, the swap button, the week sheet) pushes a new URL
 * and the link in the address bar is already the one to share. `?from=` rides along so
 * the departure comparison on the city screen still knows where the reader starts.
 *
 * What the screen answers, in order: one sentence on which city gets less rain that
 * week, the whole year as two lines (rainy days and daytime high, both cities), the
 * five facts a decision needs, and a share card that carries the answer and the URL.
 */

const COLOR_A = "#C2721A";
const COLOR_B = "#1D6FD0";

/**
 * The 52-week chart: rainy days on the left axis, daytime highs on the right one.
 *
 * It is drawn in CSS pixels, not in a fixed 720-unit viewBox, so the month names and
 * axis figures are the same 10 px on a 324 px phone card as on a wide one instead of
 * shrinking to five. The two panels—rain above, temperature below—are split by a
 * labelled band, so the temperature lines can never read as values below a rain zero.
 */
function YearCompareChart({ a, b, week, lang }: { a: City; b: City; week: number; lang: Lang }) {
  const s = t(lang);
  const c = s.compare;
  const { unit } = useUnit();
  const nameA = lang === "ko" ? a.ko : a.en;
  const nameB = lang === "ko" ? b.ko : b.en;

  const boxRef = useRef<HTMLDivElement>(null);
  const [cssW, setCssW] = useState(720);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const read = () => setCssW(el.clientWidth || 720);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const W = Math.max(280, Math.round(cssW));
  const narrow = W < 520;
  const H = narrow ? 268 : 300;
  const padL = 24;
  const padR = 36;
  const padT = 14;
  const padB = 30;
  const gap = 24; // the labelled divider between the rain panel and the temperature panel
  const plotH = H - padT - padB;
  const rainH = Math.round((plotH - gap) * 0.6);
  const tempH = plotH - gap - rainH;
  const tempTop = padT + rainH + gap;
  const bandY = padT + rainH;
  const axis = { fontSize: 10, fontWeight: 700, fill: "#64748B" } as const;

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
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] font-bold tracking-[-0.01em] text-[#475569]">
        <span className="inline-flex items-center gap-[5px]">
          <i className="block h-[3px] w-[14px] rounded-full" style={{ background: COLOR_A }} />
          {nameA}
        </span>
        <span className="inline-flex items-center gap-[5px]">
          <i className="block h-[3px] w-[14px] rounded-full" style={{ background: COLOR_B }} />
          {nameB}
        </span>
        <span className="text-[#64748B]">{c.chartSub}</span>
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
              <text x={x(w) + 3} y={H - padB + 14} {...axis}>
                {lang === "ko" ? `${i + 1}월` : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][i]}
              </text>
            ) : null}
          </g>
        ))}

        {/* the selected week, drawn under the lines */}
        <rect x={x(week) - 3} y={padT} width={6} height={tempH + (tempTop - padT)} fill="#0F1728" opacity={0.06} rx={2} />
        <line x1={x(week)} x2={x(week)} y1={padT} y2={tempTop + tempH} stroke="#0F1728" strokeWidth={1.4} strokeDasharray="3 3" opacity={0.5} />

        {/* the divider: rain ends at 0 above it, the temperature scale starts below it */}
        <rect x={padL} y={bandY} width={W - padL - padR} height={gap} fill="#F7F9FC" />
        <line x1={padL} x2={W - padR} y1={bandY} y2={bandY} stroke="#DCE4EE" strokeWidth={1} />
        <line x1={padL} x2={W - padR} y1={tempTop} y2={tempTop} stroke="#DCE4EE" strokeWidth={1} />
        <text x={padL + 2} y={bandY + gap / 2 + 3.5} {...axis} fill="#64748B">
          {lang === "ko" ? "주당 비 오는 날" : "Rainy days / wk"}
        </text>
        <text x={W - padR - 2} y={bandY + gap / 2 + 3.5} {...axis} fill="#64748B" textAnchor="end">
          {lang === "ko" ? `낮 기온 °${unit.toUpperCase()}` : `Daytime high °${unit.toUpperCase()}`}
        </text>

        {/* left axis: rainy days */}
        <text x={padL - 6} y={padT + 9} {...axis} fill="#64748B" textAnchor="end">
          7
        </text>
        <text x={padL - 6} y={bandY + 3.5} {...axis} fill="#64748B" textAnchor="end">
          0
        </text>

        {/* right axis: the real daytime-high scale of these two cities */}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={W - padR} x2={W - padR + 4} y1={tempY(t)} y2={tempY(t)} stroke="#C9D3DF" strokeWidth={1} />
            <text x={W - padR + 7} y={tempY(t) + 3.5} {...axis} textAnchor="start">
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
  week,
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
  const router = useRouter();
  const { unit } = useUnit();
  const [weekSheet, setWeekSheet] = useState(false);
  const [picker, setPicker] = useState<"a" | "b" | null>(null);
  const year = weekYear(week);
  const base = lang === "ko" ? "/ko" : "";
  const ka = a.weeks[week - 1];
  const kb = b.weeks[week - 1];
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [from, setFrom] = useState("");
  // the back link is a clean URL in SSR HTML; the week and departure ride along after mount
  const mounted = useMounted();

  const nameA = lang === "ko" ? a.ko : a.en;
  const nameB = lang === "ko" ? b.ko : b.en;
  const countryA = lang === "ko" ? a.countryKo : a.countryEn;
  const countryB = lang === "ko" ? b.countryKo : b.countryEn;
  const label = weekLabel(week, lang, year);

  // the departure rides in the address bar, never in storage
  useEffect(() => {
    const named = readFromParam();
    if (named) setFrom(named);
  }, []);
  const qs = from ? `?from=${from}` : "";

  /** the URL is the state: every control writes it, so the link is always shareable */
  const go = (slugA: string, slugB: string, w: number) => {
    router.push(`${base}/compare/${slugA}-vs-${slugB}/w${w}${qs}`);
  };

  const dryA = timingOf(a).dry;
  const dryB = timingOf(b).dry;
  const wetA = timingOf(a).wet;
  const wetB = timingOf(b).wet;

  /** the sentence that decides the week — computed in this render, so the SSR HTML carries it */
  const verdict = compareVerdict(a, b, week, lang, year);

  // the city the card and the table both mark — one source, the verdict
  const picked: City | null = verdict.winner === "a" ? a : verdict.winner === "b" ? b : null;

  useEffect(() => {
    setSharing(canNativeShare());
  }, []);

  useEffect(() => {
    document.title = `${nameA} ${c.vs} ${nameB} · ${label} · WhereSunny`;
  }, [nameA, nameB, label, c.vs]);

  useEffect(() => {
    trackGaEvent("compare_cities", { cities: `${a.slug},${b.slug}`, lang });
  }, [a.slug, b.slug, lang]);

  const shareUrl = `https://wheresunny.app/${lang === "ko" ? "ko/" : ""}compare/${a.slug}-vs-${b.slug}/w${week}`;

  const shareText = () => {
    const gradeA = gradeOf(ka.rain, ka.mm, ka.tmax);
    const gradeB = gradeOf(kb.rain, kb.mm, kb.tmax);
    // the same sentence the card shows, so what is sent and what is read agree
    const head = verdict.title;
    if (lang === "ko") {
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

  const rowLabel = "w-[92px] shrink-0 text-[11.5px] font-extrabold leading-[1.3] tracking-[-0.01em] text-[#5A6678] sm:w-[132px] sm:text-[12.5px]";
  const cell = "min-w-0 flex-1 text-center";
  const cellB = "min-w-0 flex-1 border-l border-[#EFF3F8] text-center";

  const cityButton = (side: "a" | "b") => {
    const city = side === "a" ? a : b;
    const name = side === "a" ? nameA : nameB;
    const country = side === "a" ? countryA : countryB;
    return (
      <button
        type="button"
        onClick={() => setPicker(side)}
        aria-label={`${side === "a" ? c.cityA : c.cityB}: ${name}`}
        className="flex min-h-[54px] w-full min-w-0 items-center gap-[6px] rounded-[14px] border border-line bg-white px-[8px] py-[6px] text-left shadow-[0_1px_2px_rgba(15,23,40,.04)] transition-colors hover:border-[#CBD5E1] sm:gap-[8px] sm:px-[11px] sm:py-0"
      >
        <CountryFlag cc={city.cc} className="shrink-0 text-[16px] leading-none sm:text-[17px]" />
        <span className="min-w-0 flex-1">
          {/* no truncate: a long name (Belize · San Pedro, 벨리즈 산페드로) wraps inside the
              picker at 360 px instead of clipping — ellipsis hides which city is selected */}
          <span className="block text-[13px] font-extrabold leading-[1.2] tracking-[-0.03em] text-[#0F1728] sm:text-[14.5px]">
            {name}
          </span>
          <span className="block text-[10.5px] font-semibold leading-[1.25] tracking-[-0.01em] text-[#64748B] sm:text-[11.5px]">
            {country}
          </span>
        </span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
          <path d="M5.5 9.5 12 16l6.5-6.5" stroke="#8A97A8" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    );
  };

  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-6xl px-4 pb-10 sm:px-6 lg:px-8">
        <SiteHeader lang={lang} wide segmented showUnit={false} />

        <div className="pt-4 sm:pt-5">
          <Link
            href={mounted ? `${base}/city/${a.slug}?w=${week}${from ? `&from=${from}` : ""}` : `${base}/city/${a.slug}`}
            className="inline-flex items-center gap-[3px] text-[12.5px] font-bold text-[#475569] no-underline"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 5.5 8.5 12 15 18.5" />
            </svg>
            {nameA}
          </Link>
          <h1 className="m-0 mt-[2px] text-[22px] font-extrabold leading-[1.18] tracking-[-0.045em] text-[#0F1728] [word-break:keep-all] sm:text-[27px]">
            {nameA} <span className="font-semibold text-[#526071]">{c.vs}</span> {nameB}{" "}
            <span className="text-[15px] font-bold text-[#475569] sm:text-[17px]">· {label}</span>
          </h1>
          <p className="m-0 mt-[5px] text-[12.5px] font-semibold leading-[1.5] tracking-[-0.012em] text-[#475569] [word-break:keep-all] sm:text-[13.5px]">
            {c.sub}
          </p>
        </div>

        {/* the controls: two city selectors, the swap, the week, the unit */}
        <div className="mt-[12px] grid grid-cols-[1fr_auto_1fr] items-center gap-[6px] sm:gap-2">
          {cityButton("a")}
          <button
            type="button"
            onClick={() => go(b.slug, a.slug, week)}
            aria-label={c.swap}
            title={c.swap}
            className="grid h-[44px] w-[44px] shrink-0 place-items-center rounded-full border border-line bg-white text-[#0F1728] shadow-[0_1px_2px_rgba(15,23,40,.04)] transition-colors hover:border-[#CBD5E1]"
          >
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 8h13m0 0-3.4-3.4M17 8l-3.4 3.4M20 16H7m0 0 3.4-3.4M7 16l3.4 3.4" />
            </svg>
          </button>
          {cityButton("b")}
        </div>

        <div className="mt-[8px] flex flex-wrap items-center gap-[6px]">
          <button
            type="button"
            onClick={() => setWeekSheet(true)}
            aria-label={`${c.weekPick}: ${week}`}
            className="inline-flex h-[44px] items-center gap-[6px] rounded-full border border-line bg-white px-[14px] text-[13px] font-bold tracking-[-0.02em] text-[#334155] shadow-[0_1px_2px_rgba(15,23,40,.04)] transition-colors hover:border-[#CBD5E1]"
          >
            <span className="tnum">{lang === "ko" ? `${week}주차` : `W${week}`}</span>
            <span className="text-[11.5px] font-semibold text-[#64748B]">{weekName(week, lang, year)}</span>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M5.5 9.5 12 16l6.5-6.5" stroke="#8A97A8" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <UnitToggle />
        </div>

        <section className="mt-[14px] rounded-[18px] border border-amber-line bg-[linear-gradient(180deg,#FFF9EC_0%,#FFF6E3_100%)] px-4 py-3.5">
          <div className="flex items-start gap-3">
            <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-white/80">
              <Trophy size={19} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-extrabold leading-[1.32] tracking-[-0.025em] text-[#6B4008] [word-break:keep-all] [text-wrap:balance]">
                {verdict.title}
              </div>
              <div className="mt-[3px] text-[12px] font-semibold leading-[1.45] tracking-[-0.01em] text-[#8A6413] tnum [word-break:keep-all]">
                {verdict.evidence}
              </div>
              {verdict.alt ? (
                <div className="mt-[7px] border-t border-[#F0DDB4] pt-[7px] text-[11.5px] font-bold leading-[1.45] tracking-[-0.01em] text-[#7A5A12] [word-break:keep-all]">
                  {verdict.alt}
                </div>
              ) : null}
            </div>
          </div>
        </section>

        <div className="mt-[14px] grid gap-3 lg:grid-cols-3 lg:gap-4">
          <section className="rounded-[18px] border border-line bg-white px-4 py-4 shadow-[0_1px_2px_rgba(15,23,40,.04)] lg:col-span-2">
            <h2 className="m-0 text-[16px] font-extrabold tracking-[-0.03em] text-[#0F1728]">{c.chartTitle}</h2>
            <YearCompareChart a={a} b={b} week={week} lang={lang} />
          </section>

          <section className="rounded-[18px] border border-[#D8E5F5] bg-[#F4F8FE] px-4 py-4">
            <h2 className="m-0 text-[16px] font-extrabold tracking-[-0.03em] text-[#0F1728]">{c.share}</h2>
            <p className="m-0 mt-[4px] text-[12.5px] font-semibold leading-[1.5] text-[#475569] [word-break:keep-all]">{c.shareSub}</p>
            <p className="m-0 mt-[10px] rounded-[10px] bg-white/80 px-[10px] py-[8px] text-[11.5px] font-medium leading-[1.5] text-[#334155] [word-break:keep-all] [overflow-wrap:break-word]">
              {shareText()}
            </p>
            <button
              type="button"
              onClick={onShare}
              className="mt-[10px] flex h-[46px] w-full items-center justify-center gap-2 rounded-[13px] bg-[#0B6FE8] text-[14px] font-bold text-white shadow-[0_8px_20px_-10px_rgba(11,111,232,.8)]"
            >
              {sharing ? (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 15.5V4.5M8 8.2l4-3.7 4 3.7M5.5 14v5.5h13V14" />
                </svg>
              ) : (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" />
                  <path d="M15.5 8.5v-2a2.5 2.5 0 0 0-2.5-2.5H6.5A2.5 2.5 0 0 0 4 6.5V13a2.5 2.5 0 0 0 2.5 2.5h2" />
                </svg>
              )}
              {copied ? c.copied : sharing ? c.send : c.copy}
            </button>
            <p className="m-0 mt-[7px] text-center text-[11.5px] font-semibold text-[#526071]">{c.copyNote}</p>
          </section>
        </div>

        {/* the five facts the decision needs, both cities on the same week */}
        <section className="mt-[14px] overflow-hidden rounded-[18px] border border-line bg-white shadow-[0_1px_2px_rgba(15,23,40,.04)]">
          <div className="flex items-end gap-2 border-b border-line px-3 pb-2.5 pt-3.5 sm:px-4">
            <div className="w-[92px] shrink-0 sm:w-[132px]" />
            <div className={cell}>
              <div className={`text-[14.5px] font-extrabold tracking-[-0.03em] ${picked === a ? "text-amber-deep" : "text-[#0F1728]"}`}>
                {picked === a ? <span className="mr-[3px] inline-block align-middle"><Trophy size={12} /></span> : null}
                {nameA}
              </div>
              <div className="mt-[1px] text-[11.5px] font-semibold text-[#64748B]">
                <CountryFlag cc={a.cc} className="mr-[3px] align-[-1px]" />
                {countryA}
              </div>
            </div>
            <div className={cellB}>
              <div className={`text-[14.5px] font-extrabold tracking-[-0.03em] ${picked === b ? "text-amber-deep" : "text-[#0F1728]"}`}>
                {picked === b ? <span className="mr-[3px] inline-block align-middle"><Trophy size={12} /></span> : null}
                {nameB}
              </div>
              <div className="mt-[1px] text-[11.5px] font-semibold text-[#64748B]">
                <CountryFlag cc={b.cc} className="mr-[3px] align-[-1px]" />
                {countryB}
              </div>
            </div>
          </div>

          {/* 1. the clearest two weeks of each city's year */}
          <div className="flex items-center border-b border-[#EFF3F8] px-3 py-[11px] sm:px-4">
            <div className={rowLabel}>{c.rowClear}</div>
            <div className="min-w-0 flex-1 px-1 text-center text-[13px] font-bold leading-[1.35] text-[#0F1728] tnum [word-break:keep-all]">
              {runLabel(dryA.a, dryA.b, lang)}
            </div>
            <div className={`${cellB} px-1 text-[13px] font-bold leading-[1.35] text-[#0F1728] tnum [word-break:keep-all]`}>
              {runLabel(dryB.a, dryB.b, lang)}
            </div>
          </div>

          {/* 2. the rainy season to avoid */}
          <div className="flex items-center border-b border-[#EFF3F8] px-3 py-[11px] sm:px-4">
            <div className={rowLabel}>{c.rowWet}</div>
            <div className="min-w-0 flex-1 px-1 text-center text-[13px] font-bold leading-[1.35] text-[#3F6C93] tnum [word-break:keep-all]">
              {runLabel(wetA.a, wetA.b, lang)}
            </div>
            <div className={`${cellB} px-1 text-[13px] font-bold leading-[1.35] text-[#3F6C93] tnum [word-break:keep-all]`}>
              {runLabel(wetB.a, wetB.b, lang)}
            </div>
          </div>

          {/* 3. the selected week's rain — days and millimetres */}
          <div className="flex items-center border-b border-[#EFF3F8] px-3 py-[11px] sm:px-4">
            <div className={rowLabel}>{c.rowWeekRain}</div>
            <div className="min-w-0 flex-1 px-1 text-center">
              {/* EN "under 1 rainy day/wk" is wider than the 105 px cell on a 360 px phone:
                  let it wrap on mobile, nowrap from `sm:` up */}
              <div className="text-[13px] font-extrabold leading-[1.3] text-[#0F1728] tnum sm:whitespace-nowrap">{rainDaysText(ka.rain, lang)}</div>
              <div className="mt-[1px] whitespace-nowrap text-[11.5px] font-semibold text-[#64748B] tnum">{Math.round(ka.mm)}mm</div>
            </div>
            <div className={`${cellB} px-1`}>
              <div className="text-[13px] font-extrabold leading-[1.3] text-[#0F1728] tnum sm:whitespace-nowrap">{rainDaysText(kb.rain, lang)}</div>
              <div className="mt-[1px] whitespace-nowrap text-[11.5px] font-semibold text-[#64748B] tnum">{Math.round(kb.mm)}mm</div>
            </div>
          </div>

          {/* 4. the selected week's high and low, with the cold badge */}
          <div className="flex items-center border-b border-[#EFF3F8] px-3 py-[11px] sm:px-4">
            <div className={rowLabel}>{c.rowWeekTemp}</div>
            {[
              { k: ka, side: "a" as const },
              { k: kb, side: "b" as const },
            ].map(({ k, side }) => (
              <div key={side} className={`min-w-0 flex-1 px-1 text-center ${side === "b" ? "border-l border-[#EFF3F8]" : ""}`}>
                <div className="whitespace-nowrap text-[13px] font-extrabold text-[#0F1728] tnum">
                  {lang === "ko" ? "낮" : ""} {tempValue(k.tmax, unit)}° / {lang === "ko" ? "밤" : ""} {tempValue(k.tmin, unit)}°
                </div>
                {k.tmax < 10 ? (
                  <span className="mt-[2px] inline-flex items-center gap-[3px] rounded-full bg-[#EAF2FE] px-[6px] py-[1px] text-[11.5px] font-bold text-[#2C5F94]">
                    <WeatherGlyph tone="cold" size={12} />
                    {c.cold}
                  </span>
                ) : null}
              </div>
            ))}
          </div>

          {/* 5. the trip comfort score of the same week */}
          <div className="flex items-center px-3 py-[11px] sm:px-4">
            <div className={rowLabel}>{c.rowComfort}</div>
            <div className="min-w-0 flex-1 px-1 text-center text-[13.5px] font-extrabold text-[#0F1728] tnum">{c.comfortOf(Math.round(ka.score))}</div>
            <div className={`${cellB} px-1 text-[13.5px] font-extrabold text-[#0F1728] tnum`}>{c.comfortOf(Math.round(kb.score))}</div>
          </div>
        </section>

        <p className="mt-3.5 flex gap-2 px-0.5 text-[12.5px] font-medium leading-[1.5] text-[#64748B]">
          <svg className="mt-[2px] shrink-0" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8A97A8" strokeWidth="2" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v5.5M12 7.6v.6" strokeLinecap="round" />
          </svg>
          <span>
            {c.insight(nameA, runLabel(dryA.a, dryA.b, lang), nameB, runLabel(dryB.a, dryB.b, lang))}
          </span>
        </p>

        {deep}

        <SiteFooter lang={lang} wide className="mt-8" />
      </div>

      <WeekSheet
        open={weekSheet}
        onClose={() => setWeekSheet(false)}
        lang={lang}
        year={year}
        value={week}
        current={currentWeek()}
        cells={a.weeks}
        note={lang === "ko" ? `${nameA} 날씨 기준` : `${nameA}'s weather`}
        onPick={(w) => go(a.slug, b.slug, w)}
      />

      <CityPicker
        open={picker !== null}
        onClose={() => setPicker(null)}
        lang={lang}
        title={c.pickTitle}
        exclude={picker === "a" ? b.slug : a.slug}
        onPick={(slug) => {
          const side = picker;
          setPicker(null);
          if (side === "a") go(slug, b.slug, week);
          else go(a.slug, slug, week);
        }}
      />
    </div>
  );
}
