"use client";

import Link from "next/link";
import { Sheet } from "./Sheet";
import { ArrowRight } from "./ArrowRight";
import type { Lang } from "@/lib/types";

/**
 * `날씨 점수 ⓘ` / `Weather score ⓘ` — the label, its info icon and the explanation
 * sheet (2026-12-25, design/weather-score-label).
 *
 * The label is deliberately short so it stays on one line in the 360 px three-column
 * figure card (each column ≈ 100 px) and in the compare table's 84 px label column.
 * The ⓘ opens a bottom sheet that states the score exactly as `scripts/build_weekly_data.py`
 * `clear_score()` computes it:
 *
 *   raw = 100 × (0.60 × dryness + 0.27 × temperature + 0.13 × humidity)
 *   dryness     = 1 − the week's rain probability          (60%)
 *   temperature = exp(−((daily mean − 23.5) / 9.5)²)       (27%)
 *   humidity    = 1 when RH ≤ 55%, else exp(−((RH − 55) / 26)²)  (13%)
 *   clamped to 1–100 and rounded
 *
 * There is no diurnal-range term in the formula — never mention one here. The gauge
 * colours are the same three cuts the week panel and the compare table paint:
 * 75+ mint #12B76A · 55–74 gold #F59E0B · below 55 orange #D97706.
 * Every number is a 10-year weekly normal, not a forecast.
 */

const BANDS = [
  { color: "#12B76A", ko: "75점 이상", en: "75 or above" },
  { color: "#F59E0B", ko: "55~74점", en: "55–74" },
  { color: "#D97706", ko: "55점 미만", en: "Below 55" },
] as const;

/** the circle-i glyph shared by the label and the sheet's footnote */
function InfoIcon({ size = 12 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="12" cy="12" r="9.2" />
      <path d="M12 11v5.6M12 7.4v.6" strokeLinecap="round" />
    </svg>
  );
}

/** the `날씨 점수 ⓘ` button — typography is inherited from its container so the
 *  panel's 12 px label and the compare table's label share one component.
 *  `wrap`: the compare table's 84 px label column is narrower than `Weather score ⓘ`
 *  on phones, so there it breaks at the space (`Weather` / `score ⓘ`) from the `sm`
 *  140 px column up it stays on one line. The week panel's three-column card never wraps. */
export function WeatherScoreTrigger({
  lang,
  onOpen,
  wrap = false,
  className = "",
}: {
  lang: Lang;
  onOpen: () => void;
  wrap?: boolean;
  className?: string;
}) {
  const ko = lang === "ko";
  return (
    <button
      type="button"
      data-score-info-trigger
      aria-haspopup="dialog"
      aria-label={ko ? "날씨 점수 계산 방법 보기" : "How the weather score is calculated"}
      onClick={onOpen}
      /* 40 px invisible tap area without changing the 15 px text line */
      className={`relative inline-flex items-center gap-x-[3px] ${wrap ? "max-w-full flex-wrap justify-start sm:flex-nowrap" : "justify-center whitespace-nowrap"} after:absolute after:inset-x-[-6px] after:top-1/2 after:h-[40px] after:-translate-y-1/2 after:content-[''] ${className}`}
    >
      {!ko && wrap ? (
        <>
          <span className="whitespace-nowrap">Weather </span>
          <span className="inline-flex items-center gap-[3px] whitespace-nowrap">
            score
            <InfoIcon size={12} />
          </span>
        </>
      ) : (
        <>
          <span>{ko ? "날씨 점수" : "Weather score"}</span>
          <InfoIcon size={12} />
        </>
      )}
    </button>
  );
}

/** the explanation bottom sheet opened by `WeatherScoreTrigger` */
export function WeatherScoreSheet({ open, onClose, lang }: { open: boolean; onClose: () => void; lang: Lang }) {
  const ko = lang === "ko";
  const rows = ko
    ? [
        { name: "건조", sub: "비 안 오는 날 · 1 − 강수 확률", pct: "60%" },
        { name: "기온", sub: "일평균 23.5°C 기준 · 가까울수록 높아요", pct: "27%" },
        { name: "습도", sub: "55% 이하 기준 · 높을수록 떨어져요", pct: "13%" },
      ]
    : [
        { name: "Dryness", sub: "Days without rain · 1 − rain probability", pct: "60%" },
        { name: "Temperature", sub: "Daily mean 23.5°C (74°F) · closest is best", pct: "27%" },
        { name: "Humidity", sub: "55% or below is full marks", pct: "13%" },
      ];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={ko ? "날씨 점수" : "Weather score"}
      subtitle={ko ? "10년 평균 통계 · 예보 아님" : "10-year average · not a forecast"}
    >
      <div data-score-info-sheet className="pb-[2px]">
        <p className="m-0 text-t12 font-bold leading-[1.3] text-[#64748B]">{ko ? "무엇을 합치나요" : "What goes into it"}</p>
        <ul className="m-0 mt-[8px] list-none rounded-control border border-[#E5E8EB] p-0">
          {rows.map((r, i) => (
            <li
              key={r.name}
              data-score-info-row={r.pct}
              className={`flex items-center justify-between gap-[10px] px-[14px] py-[11px] ${i ? "border-t border-[#F2F4F6]" : ""}`}
            >
              <span className="min-w-0">
                <b className="block text-t14 font-extrabold leading-[1.3] text-[#0F1728]">{r.name}</b>
                <span className="mt-[2px] block text-t12 font-semibold leading-[1.4] text-[#64748B] [word-break:keep-all]">
                  {r.sub}
                </span>
              </span>
              <b className="shrink-0 text-t18 font-extrabold leading-none text-[#0F1728] tnum">{r.pct}</b>
            </li>
          ))}
        </ul>

        <p className="mb-0 mt-[14px] text-t12 font-bold leading-[1.3] text-[#64748B]">
          {ko ? "점수 색상" : "Score color"}
        </p>
        <ul className="m-0 mt-[8px] list-none rounded-control border border-[#E5E8EB] p-0">
          {BANDS.map((b, i) => (
            <li
              key={b.color}
              data-score-info-band={b.color}
              className={`flex items-center gap-[10px] px-[14px] py-[10px] ${i ? "border-t border-[#F2F4F6]" : ""}`}
            >
              <span aria-hidden="true" className="inline-block h-[8px] w-[28px] shrink-0 rounded-full" style={{ backgroundColor: b.color }} />
              <span className="text-t14 font-extrabold leading-[1.3] text-[#0F1728]">{ko ? b.ko : b.en}</span>
              <span className="ml-auto text-t12 font-semibold leading-none text-[#64748B]">
                {ko ? (i === 0 ? "민트" : i === 1 ? "골드" : "주황") : i === 0 ? "Mint" : i === 1 ? "Gold" : "Orange"}
              </span>
            </li>
          ))}
        </ul>

        <p className="mb-0 mt-[12px] flex items-start gap-[6px] text-t12 font-semibold leading-[1.5] text-[#64748B] [word-break:keep-all]">
          <span className="mt-[2px]">
            <InfoIcon size={13} />
          </span>
          <span>
            {ko
              ? "반올림해 1~100점으로 매겨요. 10년 평균 통계라 그 주에 비가 온다고 예보하는 값은 아니에요."
              : "Rounded to 1–100. It is a 10-year average, not a forecast that it will rain that week."}
          </span>
        </p>

        <Link
          href={ko ? "/ko/data#comfort" : "/data#comfort"}
          data-score-info-link
          onClick={onClose}
          className="mt-[12px] flex h-[48px] items-center justify-center gap-[5px] rounded-control border border-[#E5E8EB] text-t14 font-extrabold text-[#B45309] transition-colors active:bg-[#FFFBEB]"
        >
          {ko ? "자세히 보기" : "See the full method"}
          <ArrowRight size={13} />
        </Link>
      </div>
    </Sheet>
  );
}
