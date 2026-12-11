"use client";

import { v3 } from "@/lib/v3";
import { WeatherGlyph, type GlyphTone } from "./WeatherGlyph";
import type { SignalKey } from "@/lib/signal";
import type { Lang } from "@/lib/types";

/**
 * The traffic light of the home board. Words carry the meaning; colour only
 * reinforces it, so the four tones stay legible on white (all above 4.5:1).
 */
export const SIGNAL_TONE: Record<
  SignalKey,
  { bar: string; chip: string; text: string }
> = {
  ideal: { bar: "bg-[#F2A33A]", chip: "border-[#F3D8AC] bg-[#FFF6E5]", text: "text-[#8A5200]" },
  fine: { bar: "bg-[#9BB0C6]", chip: "border-[#E3E9F1] bg-[#F2F5FA]", text: "text-[#334155]" },
  rain: { bar: "bg-[#5E86AD]", chip: "border-[#D3E1EE] bg-[#E9F0F7]", text: "text-[#35597F]" },
  cold: { bar: "bg-[#3F8AA0]", chip: "border-[#D6E7EC] bg-[#E8F3F7]", text: "text-[#14556B]" },
};

const GLYPH: Record<SignalKey, GlyphTone> = { ideal: "ideal", fine: "clear", rain: "wet", cold: "cold" };

export function SignalTag({
  k,
  lang,
  size = "sm",
}: {
  k: SignalKey;
  lang: Lang;
  size?: "sm" | "md";
}) {
  const s = v3(lang).signal[k];
  const t = SIGNAL_TONE[k];
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border font-bold tracking-[-0.015em] ${t.chip} ${t.text} ${
        size === "md" ? "h-[27px] px-[9px] text-[13px]" : "h-[23px] px-2 text-[12px]"
      }`}
    >
      <span aria-hidden="true" className="mr-[3px] flex items-center">
        <WeatherGlyph tone={GLYPH[k]} size={14} />
      </span>
      {s.label}
    </span>
  );
}

/** the 4px colour bar that turns a row into a signal light */
export function SignalBar({ k }: { k: SignalKey }) {
  return <span aria-hidden="true" className={`h-[38px] w-[4px] shrink-0 rounded-full ${SIGNAL_TONE[k].bar}`} />;
}
