"use client";

import { useUnit } from "./UnitProvider";
import { beadClass, weekStart, WEEKDAYS_EN, WEEKDAYS_KO } from "@/lib/format";
import { comfortScore, comfortState, comfortToneClass } from "@/lib/comfort";
import type { Badge as BadgeType, Lang } from "@/lib/types";

export function ScoreRing({ score, size = 46 }: { score: number; size?: number }) {
  const r = size === 46 ? 20 : size / 2 - 3;
  const c = 2 * Math.PI * r;
  const id = `g-${score}-${size}`;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="block -rotate-90">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFC456" />
            <stop offset="100%" stopColor="#F09A16" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#EEF2F7" strokeWidth={size === 46 ? 4 : 5} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={score >= 72 ? `url(#${id})` : "#85A5C4"}
          strokeWidth={size === 46 ? 4 : 5}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c.toFixed(1)}
          strokeDashoffset={(c * (1 - score / 100)).toFixed(1)}
        />
      </svg>
      <div
        className="absolute inset-0 grid place-items-center font-[790] tracking-[-0.04em] tnum"
        style={{ fontSize: size === 46 ? 15.5 : 20 }}
      >
        {score}
      </div>
    </div>
  );
}

/**
 * The 0–100 score, read as a plain state first and a number second:
 *   ☀️ 아주 맑음 / 쾌적 84점   ·   ☀️ Ideal / 84/100
 */
export function ComfortTag({
  score,
  lang,
  align = "center",
  onDark = false,
}: {
  score: number;
  lang: Lang;
  align?: "center" | "right" | "left";
  onDark?: boolean;
}) {
  const state = comfortState(score, lang);
  const items = align === "center" ? "items-center" : align === "right" ? "items-end" : "items-start";
  return (
    <div className={`flex flex-col ${items} gap-[1px]`}>
      <span
        className={`whitespace-nowrap text-[10.5px] font-[740] tracking-[-0.012em] ${
          onDark ? "text-[#FFD79A]" : comfortToneClass(score)
        }`}
      >
        {state}
      </span>
      <span
        className={`whitespace-nowrap text-[9px] font-[640] tracking-[-0.005em] ${
          onDark ? "text-white/55" : "text-muted2"
        } tnum`}
      >
        {comfortScore(score, lang)}
      </span>
    </div>
  );
}

/** inline version for rows and tables: "☀️ 아주 맑음 · 쾌적 84점" */
export function ComfortInline({ score, lang, className = "" }: { score: number; lang: Lang; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-[4px] whitespace-nowrap ${className}`}>
      <span className={`text-[12px] font-[720] tracking-[-0.01em] ${comfortToneClass(score)}`}>
        {comfortState(score, lang)}
      </span>
      <span className="tnum text-[10.5px] font-[600] text-muted2">{comfortScore(score, lang)}</span>
    </span>
  );
}

export function ShoulderBadge({ badge, lang }: { badge: BadgeType; lang: Lang }) {
  if (badge === "s") {
    return (
      <span className="mt-[9px] inline-flex items-center gap-1 rounded-lg border border-amber-line bg-amber-soft px-2 py-1 pl-1.5 text-[12px] font-bold text-amber-deep">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 1.8l1.9 6.6 6.6 1.9-6.6 1.9L12 18.8l-1.9-6.6L3.5 10.3l6.6-1.9z" />
          <path d="M19.4 15.2l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z" opacity=".75" />
        </svg>
        {lang === "ko" ? "Clear & Shoulder" : "Clear & Shoulder"}
      </span>
    );
  }
  if (badge === "p") {
    return (
      <span className="mt-[9px] inline-flex items-center gap-1 rounded-lg border border-line bg-[#F1F4F9] px-2 py-1 text-[12px] font-bold text-muted">
        {lang === "ko" ? "성수기" : "Peak season"}
      </span>
    );
  }
  return null;
}

export function Beads({
  beads,
  week,
  year,
  lang,
  size = 30,
  dates = false,
}: {
  beads: string;
  week: number;
  year: number;
  lang: Lang;
  size?: number;
  dates?: boolean;
}) {
  const start = weekStart(week, year);
  const days = lang === "ko" ? WEEKDAYS_KO : WEEKDAYS_EN;
  return (
    <div className="mt-[13px] flex items-start justify-between">
      {Array.from({ length: 7 }).map((_, i) => {
        const d = new Date(start);
        d.setUTCDate(d.getUTCDate() + i);
        return (
          <div key={i} className="flex flex-1 flex-col items-center gap-[5px]">
            <span
              className={`bead ${beadClass(beads[i] ?? "0")}`}
              style={size !== 30 ? { width: size, height: size, backgroundSize: `100% 100%, ${size / 2}px ${size / 2}px` } : undefined}
            />
            <span className="text-[8.5px] font-semibold uppercase tracking-[0.07em] text-[#A9B5C4]">
              {days[d.getUTCDay()]}
            </span>
            {dates ? (
              <span className="-mt-[2px] tnum text-[8px] font-[650] text-[#C2CCD9]">{d.getUTCDate()}</span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function HumidityBar({ value, tone }: { value: number; tone: "amber" | "rain" }) {
  return (
    <div className="mt-1 h-[6px] w-full overflow-hidden rounded-full bg-[#EFF3F8]">
      <div
        className="h-full rounded-full"
        style={{
          width: `${Math.min(100, value)}%`,
          background: tone === "amber" ? "linear-gradient(90deg,#FFC456,#F09A16)" : "linear-gradient(90deg,#93B4D6,#7096BF)",
        }}
      />
    </div>
  );
}

export function TempPair({
  tmax,
  tmin,
  className = "",
  light = false,
}: {
  tmax: number;
  tmin: number;
  className?: string;
  light?: boolean;
}) {
  const { unit } = useUnit();
  const f = (c: number) => (unit === "c" ? Math.round(c) : Math.round(c * 1.8 + 32));
  return (
    <span className={className}>
      <span className="tnum">{f(tmax)}°</span>
      <span className={light ? "px-[1px] font-medium text-[#C3CDD9]" : "px-[1px] font-medium text-[#C3CDD9]"}>/</span>
      <span className="tnum">{f(tmin)}°</span>
      <span className="ml-px text-[12px] font-semibold tracking-normal text-muted">{unit === "c" ? "C" : "F"}</span>
    </span>
  );
}

export function Temp({ c, className = "" }: { c: number; className?: string }) {
  const { unit } = useUnit();
  const v = unit === "c" ? Math.round(c) : Math.round(c * 1.8 + 32);
  return (
    <span className={className}>
      {v}°{unit.toUpperCase()}
    </span>
  );
}

export function Star({ size = 11 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 1.8l1.9 6.6 6.6 1.9-6.6 1.9L12 18.8l-1.9-6.6L3.5 10.3l6.6-1.9z" />
      <path d="M19.4 15.2l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z" opacity=".75" />
    </svg>
  );
}

export function Trophy({ size = 18, color = "#8A6413" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 4h8v4.2a4 4 0 01-8 0z" />
      <path d="M8 5.4H5.2v1.2A3.4 3.4 0 008.4 10M16 5.4h2.8v1.2A3.4 3.4 0 0115.6 10" />
      <path d="M12 12.2V16M9 19.6h6" />
    </svg>
  );
}

export function PackingIcon({ kind }: { kind: "temp" | "rain" | "air" }) {
  const common = { width: 13, height: 13, fill: "none", stroke: "#6B87A8", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (kind === "rain") {
    return (
      <svg {...common} aria-hidden="true">
        <path d="M7.6 13.6h8.9a3.4 3.4 0 00.4-6.8 5.1 5.1 0 00-9.8 1.2 2.8 2.8 0 00.5 5.6z" />
        <path d="M9.2 16.4l-.6 2M12.6 16.4l-.6 2M16 16.4l-.6 2" />
      </svg>
    );
  }
  if (kind === "air") {
    return (
      <svg {...common} aria-hidden="true">
        <path d="M20 12.8h-8.5a2.4 2.4 0 11.9-4.7" />
        <path d="M16.8 16.4h-9a2.3 2.3 0 10.9 2.3" />
        <path d="M12 6.6V4.4" />
      </svg>
    );
  }
  return (
    <svg {...common} aria-hidden="true">
      <path d="M4.5 9.5L12 5l7.5 4.5v9H4.5z" />
      <path d="M9 18.5v-4h6v4" />
    </svg>
  );
}
