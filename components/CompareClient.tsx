"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { t } from "@/lib/i18n";
import { currentWeek, monthIndex, weekLabel, weekRange, weekYear } from "@/lib/format";
import { weekName } from "@/lib/v3";
import { WeekSheet } from "./WeekSheet";
import { gradeOf, gradeToneClass } from "@/lib/comfort";
import { seasonFor, seasonLabel } from "@/lib/seasons";
import { rainLevel, rainMmShort } from "@/lib/rain";
import { HumidityBar, TempPair, Trophy } from "./primitives";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { CountryFlag } from "./CountryFlag";
import { WeatherGlyph } from "./WeatherGlyph";
import { canNativeShare, shareLink } from "./share";
import { trackGaEvent } from "@/lib/ga";
import type { City, Lang, WeekCell } from "@/lib/types";

function RainDots({ cell }: { cell: WeekCell }) {
  return (
    <div className="flex items-center justify-center gap-[3px]">
      {Array.from({ length: 7 }).map((_, i) => {
        const b = cell.beads[i] ?? "0";
        return (
          <span
            key={i}
            className={`block h-[10px] w-[10px] rounded-full ${
              b === "2" ? "bg-[#7096BF]" : b === "1" ? "bg-[#F3C782]" : "bg-[#F7C25C]"
            }`}
          />
        );
      })}
    </div>
  );
}

function SeasonCell({ city, week, lang }: { city: City; week: number; lang: Lang }) {
  const season = seasonFor(city.season, monthIndex(week, weekYear(week)));
  if (!season) {
    return <span className="text-[12px] font-semibold text-[#8A97A8]">–</span>;
  }
  const cls =
    season.state === "peak"
      ? "border-amber-line bg-amber-soft text-amber-deep"
      : season.state === "off"
        ? "border-[#DCE6F1] bg-[#E9F0F7] text-[#4E719A]"
        : "border-line bg-[#F1F4F9] text-[#5A6678]";
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-[3px] text-[12px] font-[680] ${cls}`}>
      {seasonLabel(season.state, lang)}
    </span>
  );
}

export function CompareClient({
  a,
  b,
  week,
  lang,
}: {
  a: City;
  b: City;
  week: number;
  lang: Lang;
}) {
  const s = t(lang);
  const router = useRouter();
  const [weekSheet, setWeekSheet] = useState(false);
  const year = weekYear(week);
  const base = lang === "ko" ? "/ko" : "";
  const ka = a.weeks[week - 1];
  const kb = b.weeks[week - 1];
  const [copied, setCopied] = useState(false);
  /** the share sheet is only offered after mount, so the server HTML and the
   *  first client render cannot disagree about the button's label */
  const [sharing, setSharing] = useState(false);
  const nameA = lang === "ko" ? a.ko : a.en;
  const nameB = lang === "ko" ? b.ko : b.en;
  const label = weekLabel(week, lang, year);
  /**
   * The comparison answers one question — where will I get wet? — so the winner is
   * the city with fewer rainy days, and only when the count is a tie does the rain
   * total (then the grade) break it. The old 100-point comfort score decided the
   * banner, and 67 vs 66 told a reader nothing about rain.
   */
  const dayA = rainLevel(ka.rain);
  const dayB = rainLevel(kb.rain);
  const mmGap = kb.mm - ka.mm;
  // fewer rainy days decides — the same buckets the reader sees, so the sentence
  // can never say "fewer days" over a row that shows more
  const dayWinner = dayA === dayB ? null : dayA < dayB ? a : b;
  const mmWinner = Math.abs(mmGap) >= 10 ? (mmGap > 0 ? a : b) : null;
  const winner = dayWinner ?? mmWinner;
  // one city drier by count, the other by volume: say both, don't pick a favourite
  const split = dayWinner && mmWinner && dayWinner !== mmWinner ? { days: dayWinner, mm: mmWinner } : null;

  const bestA = a.best[0];
  const bestB = b.best[0];

  useEffect(() => {
    setSharing(canNativeShare());
  }, []);

  useEffect(() => {
    document.title = `${nameA} ${s.compare.vs} ${nameB} · ${label} · WhereSunny`;
  }, [nameA, nameB, label, s.compare.vs]);

  // every route into a comparison ends on this screen — the picker on a city screen,
  // a shared link, a search result — so the mount is where one comparison is counted,
  // once, instead of twice on the way in
  useEffect(() => {
    trackGaEvent("compare_cities", {
      cities: `${a.slug},${b.slug}`,
      lang,
    });
  }, [a.slug, b.slug, lang]);

  /** the shared text carries the answer, not just a link nobody taps */
  const shareText = () => {
    const gradeA = gradeOf(ka.rain, ka.mm, ka.tmax);
    const gradeB = gradeOf(kb.rain, kb.mm, kb.tmax);
    const head = split
      ? s.compare.splitRain(label, split.days === a ? nameA : nameB, split.mm === a ? nameA : nameB)
      : winner
        ? s.compare.winsRain(label, winner === a ? nameA : nameB)
        : s.compare.closeRain(label);
    if (lang === "ko") {
      return [
        head,
        `${nameA} 주당 비 ${rainMmShort(ka.rain, ka.mm, lang)} · ${gradeA.emoji} ${gradeA.ko}`,
        `${nameB} 주당 비 ${rainMmShort(kb.rain, kb.mm, lang)} · ${gradeB.emoji} ${gradeB.ko}`,
      ].join("\n");
    }
    return [
      head,
      `${nameA} — ${rainMmShort(ka.rain, ka.mm, lang)} a week · ${gradeA.en}`,
      `${nameB} — ${rainMmShort(kb.rain, kb.mm, lang)} a week · ${gradeB.en}`,
    ].join("\n");
  };

  /** one tap: the share sheet on a phone, the clipboard (with the link) elsewhere */
  const onShare = async () => {
    const url = `https://wheresunny.app/${lang === "ko" ? "ko/" : ""}compare/${a.slug}-vs-${b.slug}/w${week}`;
    const outcome = await shareLink({
      title: `${nameA} ${s.compare.vs} ${nameB} · ${label} · WhereSunny`,
      text: shareText(),
      url,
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

  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-screen px-5 pb-[26px]">
        <SiteHeader lang={lang} />

        <div className="mt-3 flex items-start gap-[10px]">
          <Link
            href={`${lang === "ko" ? "/ko" : ""}/city/${a.slug}?w=${week}`}
            aria-label={s.city.back}
            className="mt-[3px] grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full border border-line bg-white text-ink2"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 5.5L8.5 12 15 18.5" />
            </svg>
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="m-0 text-[25px] font-[780] leading-[1.14] tracking-[-0.04em]">
              {nameA} <span className="font-[500] text-[#71818F]">{s.compare.vs}</span> {nameB}
            </h1>
            <p className="mb-0 mt-1 text-[13px] font-semibold leading-[1.4] text-[#475569] [word-break:keep-all]">
              {s.compare.sub}
            </p>
            <button
              type="button"
              onClick={() => setWeekSheet(true)}
              className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold text-[#475569]"
            >
              {weekName(week, lang, year)} · {lang === "ko" ? "주간 바꿔 비교" : "compare another week"}
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M5.5 9.5 12 16l6.5-6.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>

        <section className="mt-[16px] flex items-center gap-3 rounded-[18px] border border-amber-line bg-[linear-gradient(180deg,#FFF9EC_0%,#FFF6E3_100%)] px-4 py-3.5">
          <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-white/80">
            <Trophy size={19} />
          </span>
          <div className="min-w-0">
            <div className="text-[15px] font-[760] leading-[1.3] tracking-[-0.025em] text-[#6B4008] [word-break:keep-all] [text-wrap:balance]">
              {split
                ? s.compare.splitRain(
                    label,
                    lang === "ko" ? (split.days === a ? a.ko : b.ko) : split.days.en,
                    lang === "ko" ? (split.mm === a ? a.ko : b.ko) : split.mm.en
                  )
                : winner
                  ? s.compare.winsRain(label, lang === "ko" ? (winner === a ? a.ko : b.ko) : winner.en)
                  : s.compare.closeRain(label)}
            </div>
            <div className="mt-0.5 text-[12px] font-[600] text-[#8A6413] tnum">
              {s.compare.rainPair(
                rainMmShort(ka.rain, ka.mm, lang),
                rainMmShort(kb.rain, kb.mm, lang)
              )}
            </div>
          </div>
        </section>

        <div className="card mt-4 overflow-hidden">
          <div className="grid grid-cols-[72px_1fr_1fr] items-end border-b border-line px-3 pb-2.5 pt-3.5">
            <div />
            <div className="text-center">
              <div className={`text-[15px] font-[760] tracking-[-0.03em] ${winner === a ? "text-amber-deep" : "text-ink2"}`}>
                {winner === a ? <span className="mr-1 inline-block align-middle"><Trophy size={13} /></span> : null}
                {nameA}
              </div>
              <div className="mt-0.5 text-[12px] font-[680] text-muted">
                <CountryFlag cc={a.cc} className="mr-[3px] align-[-1px]" />
                {lang === "ko" ? a.countryKo : a.countryEn}
              </div>
            </div>
            <div className="border-l border-line-soft text-center">
              <div className={`text-[15px] font-[760] tracking-[-0.03em] ${winner === b ? "text-amber-deep" : "text-ink2"}`}>
                {winner === b ? <span className="mr-1 inline-block align-middle"><Trophy size={13} /></span> : null}
                {nameB}
              </div>
              <div className="mt-0.5 text-[12px] font-[680] text-muted">
                <CountryFlag cc={b.cc} className="mr-[3px] align-[-1px]" />
                {lang === "ko" ? b.countryKo : b.countryEn}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-[72px_1fr_1fr] items-center border-b border-line-soft px-3 py-3">
            <div className="micro">{s.compare.gradeRow}</div>
            <div className="text-center">
              <div className={`flex items-center justify-center gap-[6px] text-[15px] font-[760] tracking-[-0.02em] ${gradeToneClass(ka.rain, ka.mm, ka.tmax)}`}>
                <WeatherGlyph tone={gradeOf(ka.rain, ka.mm, ka.tmax).tone} size={20} />
                {lang === "ko" ? gradeOf(ka.rain, ka.mm, ka.tmax).ko : gradeOf(ka.rain, ka.mm, ka.tmax).en}
              </div>
            </div>
            <div className="border-l border-line-soft text-center">
              <div className={`flex items-center justify-center gap-[6px] text-[15px] font-[760] tracking-[-0.02em] ${gradeToneClass(kb.rain, kb.mm, kb.tmax)}`}>
                <WeatherGlyph tone={gradeOf(kb.rain, kb.mm, kb.tmax).tone} size={20} />
                {lang === "ko" ? gradeOf(kb.rain, kb.mm, kb.tmax).ko : gradeOf(kb.rain, kb.mm, kb.tmax).en}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-[72px_1fr_1fr] items-center border-b border-line-soft px-3 py-3">
            <div className="micro">{s.compare.rainRow}</div>
            <div className="text-center">
              <RainDots cell={ka} />
              <div className="mt-1 whitespace-nowrap text-[12px] font-[650] text-muted tnum">
                {rainMmShort(ka.rain, ka.mm, lang)}
              </div>
            </div>
            <div className="border-l border-line-soft text-center">
              <RainDots cell={kb} />
              <div className="mt-1 whitespace-nowrap text-[12px] font-[650] text-muted tnum">
                {rainMmShort(kb.rain, kb.mm, lang)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-[72px_1fr_1fr] items-center border-b border-line-soft px-3 py-3">
            <div className="micro">{s.compare.highRow}</div>
            <div className="text-center text-[18px] font-[770] tracking-[-0.035em] text-ink">
              <TempPair tmax={ka.tmax} tmin={ka.tmin} />
            </div>
            <div className="border-l border-line-soft text-center text-[18px] font-[770] tracking-[-0.035em] text-ink">
              <TempPair tmax={kb.tmax} tmin={kb.tmin} />
            </div>
          </div>

          <div className="grid grid-cols-[72px_1fr_1fr] items-center border-b border-line-soft px-3 py-3">
            <div className="micro">{s.compare.humRow}</div>
            <div className="px-2 text-center">
              <div className="text-[15px] font-[760] tnum text-ink">
                {ka.rh}
                <span className="text-[12px] font-semibold text-muted">%</span>
              </div>
              <HumidityBar value={ka.rh} tone="amber" />
            </div>
            <div className="border-l border-line-soft px-2 text-center">
              <div className="text-[15px] font-[760] tnum text-ink">
                {kb.rh}
                <span className="text-[12px] font-semibold text-muted">%</span>
              </div>
              <HumidityBar value={kb.rh} tone="rain" />
            </div>
          </div>

          <div className="grid grid-cols-[72px_1fr_1fr] items-center px-3 py-3">
            <div className="micro">{s.compare.seasonRow}</div>
            <div className="text-center">
              <SeasonCell city={a} week={week} lang={lang} />
            </div>
            <div className="border-l border-line-soft text-center">
              <SeasonCell city={b} week={week} lang={lang} />
            </div>
          </div>
        </div>

        <p className="mt-3.5 flex gap-2 px-0.5 text-[12.5px] font-[500] leading-[1.5] text-muted">
          <svg className="mt-[2px] shrink-0" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8A97A8" strokeWidth="2" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v5.5M12 7.6v.6" strokeLinecap="round" />
          </svg>
          <span>
            {s.compare.insight(
              nameA,
              weekLabel(bestA[0], lang, year),
              nameB,
              weekLabel(bestB[0], lang, year)
            )}
          </span>
        </p>

        <section className="card mt-4 px-4 py-4">
          <h2 className="m-0 text-[16px] font-[740] tracking-[-0.025em]">{s.compare.share}</h2>
          <p className="mb-0 mt-1 text-[13px] font-medium text-muted">{s.compare.shareSub}</p>
          <button
            type="button"
            onClick={onShare}
            className="mt-3 flex h-[50px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#0B6FE8] text-[14.5px] font-[700] text-white shadow-[0_8px_20px_-10px_rgba(11,111,232,.8)]"
          >
            {sharing ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 15.5V4.5M8 8.2l4-3.7 4 3.7M5.5 14v5.5h13V14" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" />
                <path d="M15.5 8.5v-2a2.5 2.5 0 00-2.5-2.5H6.5A2.5 2.5 0 004 6.5V13a2.5 2.5 0 002.5 2.5h2" />
              </svg>
            )}
            {copied ? s.compare.copied : sharing ? s.compare.send : s.compare.copy}
          </button>
          <p className="mb-0 mt-2 text-center text-[12px] font-medium text-muted">{s.compare.copyNote}</p>
        </section>

        <SiteFooter lang={lang} className="mt-7" />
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
        onPick={(w) => router.push(`${base}/compare/${a.slug}-vs-${b.slug}/w${w}`)}
      />
    </div>
  );
}
