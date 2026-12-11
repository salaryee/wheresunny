export function SunLogo({ size = 21 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {/* the disc holds still; only the rays turn and breathe (see .sun-rays) */}
      <circle cx="12" cy="12" r="4.5" fill="#F7A11A" />
      <g className="sun-rays" stroke="#F7A11A" strokeWidth="2.1" strokeLinecap="round">
        <path d="M12 2.4v2.3M12 19.3v2.3M2.4 12h2.3M19.3 12h2.3M5.2 5.2l1.7 1.7M17.1 17.1l1.7 1.7M18.8 5.2l-1.7 1.7M6.9 17.1l-1.7 1.7" />
      </g>
    </svg>
  );
}

export function Brand({ lang }: { lang: "en" | "ko" }) {
  return (
    <a href={lang === "ko" ? "/ko" : "/"} className="flex items-center gap-[7px] text-ink no-underline">
      <SunLogo />
      <span className="text-[16.5px] font-[780] tracking-[-0.035em]">
        Where<em className="not-italic text-[#A85B00]">Sunny</em>
      </span>
    </a>
  );
}
