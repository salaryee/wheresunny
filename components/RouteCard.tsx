"use client";

import { t } from "@/lib/i18n";
import { deltaText, outfitTransition, tempDelta, tempValue } from "@/lib/origin";
import { rainShort } from "@/lib/rain";
import { useUnit } from "./UnitProvider";
import type { Lang } from "@/lib/types";

type Side = { tmax: number; tmin: number; rain: number; rh: number };

export function tempStr(c: number, unit: "c" | "f"): string {
  return `${tempValue(c, unit)}°`;
}

function DeltaPill({ delta }: { delta: number }) {
  const warm = delta >= 3;
  const cool = delta <= -3;
  return (
    <span
      className={`inline-flex h-[22px] items-center rounded-full border px-[8px] text-[11.5px] font-[780] tracking-[-0.015em] ${
        cool
          ? "border-[rgba(147,180,214,0.36)] bg-[rgba(147,180,214,0.16)] text-[#A9C9E8]"
          : warm
          ? "border-[rgba(245,165,36,0.36)] bg-[rgba(245,165,36,0.16)] text-[#FFC46A]"
          : "border-white/20 bg-white/10 text-white/75"
      }`}
    >
      {deltaText(delta)}
    </span>
  );
}

/** Origin → destination: the temperature jump and what that means for clothes. */
export function RouteCard({
  lang,
  originName,
  destName,
  origin,
  dest,
  onChangeOrigin,
}: {
  lang: Lang;
  originName: string;
  destName: string;
  origin: Side;
  dest: Side;
  onChangeOrigin: () => void;
}) {
  const s = t(lang);
  const { unit } = useUnit();
  const delta = tempDelta(dest.tmax, origin.tmax, unit);
  const guide = outfitTransition(dest.tmax, origin.tmax);
  const tone = delta >= 3 ? "text-[#FFC46A]" : delta <= -3 ? "text-[#A9C9E8]" : "text-white";

  return (
    <section className="relative mt-[14px] overflow-hidden rounded-[22px] bg-[linear-gradient(152deg,#0B1220_0%,#152A47_56%,#1D3D64_100%)] px-[15px] pb-[13px] pt-[15px] text-white shadow-[0_2px_4px_rgba(11,18,32,.16),0_20px_42px_-24px_rgba(11,18,32,.62)]">
      <div className="pointer-events-none absolute -right-[70px] -top-[110px] h-[200px] w-[200px] rounded-full bg-[radial-gradient(circle,rgba(245,165,36,.34),rgba(245,165,36,0)_68%)]" />
      <div className="pointer-events-none absolute -bottom-[110px] -left-[80px] h-[170px] w-[170px] rounded-full bg-[radial-gradient(circle,rgba(11,111,232,.4),rgba(11,111,232,0)_70%)]" />

      <div className="relative flex items-center">
        <div className="w-[92px]">
          <button type="button" onClick={onChangeOrigin} className="block max-w-full text-left">
            <span className="flex items-center gap-[3px] text-[8.5px] font-[750] uppercase tracking-[0.11em] text-white/60">
              {s.route.from}
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 9.5l6 6 6-6" />
              </svg>
            </span>
            <span className="mt-[2px] block truncate text-[10.5px] font-[700] tracking-[-0.012em] text-white/80">{originName}</span>
          </button>
          <div className={`mt-[5px] text-[34px] font-[790] leading-none tracking-[-0.05em] tnum ${tone}`}>
            {tempStr(origin.tmax, unit)}
          </div>
          <div className="mt-[5px] text-[10.5px] font-[600] tracking-[-0.005em] text-white/60 tnum">
            {s.route.low(tempStr(origin.tmin, unit))}
          </div>
        </div>

        <div className="flex flex-1 flex-col items-center gap-[7px] px-[6px]">
          <div className="flex h-[18px] w-full items-center">
            <span className="h-0 flex-1 border-t-[1.5px] border-dashed border-white/30" />
            <span className="mx-1 grid h-[22px] w-[22px] place-items-center rounded-full border border-[rgba(255,196,106,.4)] bg-[rgba(255,196,106,.16)] text-[#FFC46A]">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M21 15.4l-8-4.6V4.2a1 1 0 10-2 0v6.6l-8 4.6v-2.1l6-3.5V5.6L6.5 7V5.2l4-1.1 4 1.1V7L12 5.8v4.2l6 3.5z" />
              </svg>
            </span>
            <span className="h-0 flex-1 border-t-[1.5px] border-dashed border-white/30" />
          </div>
          <DeltaPill delta={delta} />
        </div>

        <div className="w-[92px] text-right">
          <div className="text-[8.5px] font-[750] uppercase tracking-[0.11em] text-white/60">{s.route.to}</div>
          <div className="mt-[2px] truncate text-[10.5px] font-[700] tracking-[-0.012em] text-white/80">{destName}</div>
          <div className="mt-[5px] text-[34px] font-[790] leading-none tracking-[-0.05em] text-[#FFC46A] tnum">
            {tempStr(dest.tmax, unit)}
          </div>
          <div className="mt-[5px] text-[10.5px] font-[600] tracking-[-0.005em] text-white/60 tnum">
            {s.route.low(tempStr(dest.tmin, unit))}
          </div>
        </div>
      </div>

      <div className="relative mt-[14px] rounded-[13px] border border-[rgba(245,165,36,.28)] bg-[rgba(245,165,36,.13)] px-3 pb-[10px] pt-[11px]">
        <div className="flex items-center gap-[5px] text-[8.5px] font-[760] uppercase tracking-[0.11em] text-[#FFCA7D]">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4.5 9.5L12 5l7.5 4.5v9H4.5z" />
            <path d="M9 18.5v-4h6v4" />
          </svg>
          {s.route.guideLabel}
        </div>
        <p className="m-0 mt-[7px] text-[14px] font-[750] leading-[1.42] tracking-[-0.028em] text-[#FFF4E1] [word-break:keep-all]">
          {guide[lang]}
        </p>
        <p className="m-0 mt-[7px] text-[9.5px] font-[600] tracking-[-0.002em] text-white/50">{s.route.basis}</p>
      </div>

      <div className="relative mt-[13px] border-t border-white/10 pt-[10px]">
        <div className="flex items-center pb-[5px] text-[8px] font-[750] uppercase tracking-[0.1em] text-white/45">
          <span className="flex-1" />
          <span className="w-[80px] text-right">{originName}</span>
          <span className="w-[80px] text-right">{destName}</span>
        </div>
        {[
          {
            k: s.route.highLow,
            a: (
              <span className="tnum">
                {tempStr(origin.tmax, unit)}
                <span className="px-[1px] font-medium text-white/40">/</span>
                {tempStr(origin.tmin, unit)}
              </span>
            ),
            b: (
              <span className="tnum">
                {tempStr(dest.tmax, unit)}
                <span className="px-[1px] font-medium text-white/40">/</span>
                {tempStr(dest.tmin, unit)}
              </span>
            ),
          },
          {
            k: s.route.rain,
            a: <span>{rainShort(origin.rain, lang)}</span>,
            b: <span className="text-[#FFC46A]">{rainShort(dest.rain, lang)}</span>,
          },
          {
            k: s.route.rh,
            a: <span className="tnum">{origin.rh}%</span>,
            b: <span className="tnum text-[#FFC46A]">{dest.rh}%</span>,
          },
        ].map((row) => (
          <div key={row.k} className="flex h-[25px] items-center text-[11.5px]">
            <span className="flex-1 text-[10.5px] font-[650] tracking-[-0.005em] text-white/55">{row.k}</span>
            <span className="w-[80px] text-right font-[700] tracking-[-0.015em] text-[#E4ECF6]">{row.a}</span>
            <span className="w-[80px] text-right font-[700] tracking-[-0.015em] text-[#E4ECF6]">{row.b}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
