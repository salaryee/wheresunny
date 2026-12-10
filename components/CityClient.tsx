"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { t } from "@/lib/i18n";
import { monthIndex, scoreColor, weekLabel, weekOfMonth, weekRange, weekYear } from "@/lib/format";
import { packingChips, weekStory } from "@/lib/verdict";
import { PackingIcon, Star, TempPair } from "./primitives";
import { WeekSheet } from "./WeekSheet";
import { CityPicker } from "./CityPicker";
import { LangToggle, UnitToggle } from "./Toggles";
import type { City, Lang } from "@/lib/types";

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
  initialWeek,
  currentWeek,
}: {
  city: City;
  lang: Lang;
  initialWeek: number;
  currentWeek: number;
}) {
  const s = t(lang);
  const router = useRouter();
  const [week, setWeek] = useState(initialWeek);
  const [weekSheet, setWeekSheet] = useState(false);
  const [picker, setPicker] = useState(false);
  const [copied, setCopied] = useState(false);
  const year = weekYear(week);
  const k = city.weeks[week - 1];
  const story = useMemo(() => weekStory(city, week, lang, year), [city, week, lang, year]);
  const chips = packingChips(city, week, lang);
  const best = city.best[0];

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("w", String(week));
    window.history.replaceState(null, "", url.toString());
  }, [week]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  const columns = 13;

  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-screen px-5 pb-[26px]">
        <header className="sticky top-0 z-30 -mx-5 flex h-[54px] items-center justify-between bg-bg/80 px-5 backdrop-blur-md">
          <Link
            href={lang === "ko" ? "/ko" : "/"}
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
          <div className="text-[9.5px] font-[680] uppercase tracking-[0.13em] text-muted2">
            {lang === "ko" ? city.countryKo : city.countryEn}
          </div>
          <h1 className="m-0 mt-1 text-[34px] font-[780] leading-[1.06] tracking-[-0.04em]">
            {lang === "ko" ? city.ko : city.en}
          </h1>
          <div className="mt-1.5 text-[12.5px] font-medium tracking-[-0.005em] text-muted tnum">
            {Math.abs(city.lat).toFixed(2)}°{city.lat >= 0 ? "N" : "S"} {Math.abs(city.lon).toFixed(2)}°
            {city.lon >= 0 ? "E" : "W"}
            {city.elev != null ? ` · ${city.elev} m` : ""}
          </div>
        </div>

        <section className="mt-[18px] rounded-[18px] border border-amber-line bg-[linear-gradient(180deg,#FFF9EC_0%,#FFF6E3_100%)] px-4 pb-[15px] pt-[13px]">
          <div className="flex items-center gap-1.5 text-[9px] font-[750] uppercase tracking-[0.11em] text-[#B4781A]">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 1.8l1.9 6.6 6.6 1.9-6.6 1.9L12 18.8l-1.9-6.6L3.5 10.3l6.6-1.9z" />
              <path d="M19.4 15.2l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z" opacity=".75" />
            </svg>
            {s.city.verdictLabel}
          </div>
          <p className="mb-0 mt-[6px] text-[15.5px] font-[560] leading-[1.4] tracking-[-0.02em] text-[#7A5312]">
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

        <button type="button" onClick={() => setWeekSheet(true)} className="mt-[18px] flex w-full items-baseline justify-between text-left">
          <span className="text-[15px] font-[720] tracking-[-0.025em]">{s.city.heatTitle}</span>
          <span className="text-[11.5px] font-[600] text-muted2">{s.city.heatHint}</span>
        </button>

        <div className="card mt-2.5 px-3 pb-3 pt-3">
          <div className="grid gap-[2px]" style={{ gridTemplateColumns: `14px repeat(${columns}, 1fr)` }}>
            <div />
            {Array.from({ length: columns }).map((_, c) => {
              const w = 4 * c + 1;
              const m = monthIndex(w, year);
              const same = c > 0 && monthIndex(4 * (c - 1) + 1, year) === m;
              return (
                <div key={`m${c}`} className="pb-1 text-center text-[8.5px] font-[700] uppercase tracking-[0.02em] text-[#A9B5C4]">
                  {same ? "" : s.monthShort[m].replace("월", "")}
                </div>
              );
            })}
          </div>
          <div className="grid gap-[2px]" style={{ gridTemplateColumns: `14px repeat(${columns}, 1fr)` }}>
            {[0, 1, 2, 3].map((r) => (
              <div
                key={`r${r}`}
                style={{ gridColumn: 1, gridRow: r + 1 }}
                className="flex items-center text-[7.5px] font-[700] tracking-[0.02em] text-[#B6C1CE]"
              >
                W{r + 1}
              </div>
            ))}
            {Array.from({ length: 52 }).map((_, i) => {
              const w = i + 1;
              const c = Math.floor((w - 1) / 4);
              const r = (w - 1) % 4;
              const cell = city.weeks[w - 1];
              const on = w === week;
              return (
                <button
                  key={w}
                  type="button"
                  onClick={() => setWeek(w)}
                  aria-label={weekLabel(w, lang, year)}
                  aria-current={on ? "true" : undefined}
                  className="h-[24px] rounded-[5px] transition-transform active:scale-95"
                  style={{
                    gridColumn: c + 2,
                    gridRow: r + 1,
                    background: scoreColor(cell.score),
                    boxShadow: on ? "0 0 0 2px #fff, 0 0 0 3.6px #0B1220" : undefined,
                  }}
                />
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 px-0.5">
            <span className="text-[9px] font-[650] uppercase tracking-[0.1em] text-muted2">{s.city.rainy}</span>
            <div className="h-[6px] flex-1 rounded-full bg-[linear-gradient(90deg,#4C7EA8_0%,#CFDCE8_38%,#EDEFF2_58%,#FADCA6_78%,#F5A524_100%)]" />
            <span className="text-[9px] font-[650] uppercase tracking-[0.1em] text-muted2">{s.city.clear}</span>
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-line-soft pt-2.5 text-[11px]">
            <span className="font-[600] text-ink2">
              <span className="mr-1 inline-block h-[7px] w-[7px] rounded-full bg-ink align-middle" />
              {s.city.yourWeek} · {weekLabel(week, lang, year)} = <b className="tnum font-[750]">{k.score}</b>
            </span>
            <span className="font-[600] text-muted2">
              {s.city.best}: {weekLabel(best[0], lang, year)} = <b className="tnum font-[750] text-ink2">{best[2]}</b>
            </span>
          </div>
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
                onClick={() => setWeek(a)}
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
                    {(city.weeks[a - 1].rain + city.weeks[e - 1].rain).toFixed(1)} {lang === "ko" ? "일 비" : "rainy days"} ·{" "}
                    <TempPair tmax={(city.weeks[a - 1].tmax + city.weeks[e - 1].tmax) / 2} tmin={(city.weeks[a - 1].tmin + city.weeks[e - 1].tmin) / 2} />
                  </span>
                </span>
                <span className="tnum shrink-0 text-[20px] font-[790] tracking-[-0.04em] text-ink">{score}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-[22px] flex items-baseline justify-between">
          <h2 className="m-0 text-[16px] font-[730] tracking-[-0.028em]">{s.city.packing}</h2>
          <span className="text-[11px] font-[600] text-muted2">{weekLabel(week, lang, year)}</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {chips.map((c, i) => (
            <span key={c} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-[11px] py-[7px] text-[12px] font-[640] text-ink2 shadow-[0_1px_2px_rgba(13,26,45,.04)]">
              <PackingIcon kind={i === 0 ? "temp" : i === 1 ? "rain" : "air"} />
              {c}
            </span>
          ))}
        </div>

        <section className="mt-[22px]">
          <div className="mb-1.5 flex items-center justify-between px-0.5 text-[8.5px] font-[650] uppercase tracking-[0.12em] text-[#9AA6B6]">
            <span>{s.home.ad}</span>
            <span>{s.home.whyAd}</span>
          </div>
          <div className="mx-auto grid min-h-[250px] w-[300px] place-items-center rounded-[14px] border border-line bg-[#FBFCFE] text-center">
            <div className="text-[11px] font-[550] leading-[1.6] text-[#93A1B4]">
              <b className="block text-[12.5px] font-bold tracking-[0.04em] text-[#7C8CA1]">300 × 250</b>
              Display ad — reserved height
            </div>
          </div>
        </section>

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

        <footer className="mt-6 text-center text-[10px] font-[500] text-[#9AA6B6]">
          {s.city.dataNote} · {weekRange(week, lang, year)}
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

      <CityPicker
        open={picker}
        onClose={() => setPicker(false)}
        lang={lang}
        title={s.city.pickCompare}
        exclude={city.slug}
        onPick={(slug) =>
          router.push(`${lang === "ko" ? "/ko" : ""}/compare/${city.slug}-vs-${slug}/w${week}`)
        }
      />
    </div>
  );
}
