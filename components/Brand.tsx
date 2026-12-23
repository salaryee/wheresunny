export function SunLogo({ size = 21, mono = false }: { size?: number; mono?: boolean }) {
  const tone = mono ? "currentColor" : "#F7A11A";
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {/* the disc holds still; only the rays turn and breathe (see .sun-rays). In the
          footer the mark is a still, single-tone grey (`mono` — color from parent) */}
      <circle cx="12" cy="12" r="4.5" fill={tone} />
      <g className={mono ? undefined : "sun-rays"} stroke={tone} strokeWidth="2.1" strokeLinecap="round">
        <path d="M12 2.4v2.3M12 19.3v2.3M2.4 12h2.3M19.3 12h2.3M5.2 5.2l1.7 1.7M17.1 17.1l1.7 1.7M18.8 5.2l-1.7 1.7M6.9 17.1l-1.7 1.7" />
      </g>
    </svg>
  );
}

export function Brand({ lang }: { lang: "en" | "ko" }) {
  return (
    <a href={lang === "ko" ? "/ko" : "/"} className="flex items-center gap-[7px] text-ink no-underline">
      <SunLogo />
      <span className="text-t16 font-[780]">
        Where<em className="not-italic text-[#A85B00]">Sunny</em>
      </span>
    </a>
  );
}
