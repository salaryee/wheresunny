import type { Tone } from "@/lib/comfort";

/**
 * The 4 grades as small drawn icons (13–14px), so the 52-week grid reads the same
 * on every phone: a sun, sun behind a cloud, a cloud, a cloud with drops. Drawn with
 * currentColor and a tone-specific ink so they stay legible on the grade colour.
 */
export function WeatherGlyph({ tone, size = 14 }: { tone: Tone; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
      {tone === "ideal" ? (
        <>
          <circle cx="8" cy="8" r="3.15" fill="currentColor" />
          <g stroke="currentColor" strokeWidth="1.45" strokeLinecap="round">
            <path d="M8 1.5v1.7M8 12.8v1.7M1.5 8h1.7M12.8 8h1.7" />
            <path d="M3.4 3.4l1.2 1.2M11.5 11.5l1.2 1.2M12.6 3.4l-1.2 1.2M4.6 11.5l-1.2 1.2" />
          </g>
        </>
      ) : null}

      {tone === "clear" ? (
        <>
          <circle cx="10.7" cy="5.2" r="2.15" fill="currentColor" />
          <g stroke="currentColor" strokeWidth="1.25" strokeLinecap="round">
            <path d="M10.7 1.3v1.1M14.7 5.2h-1.1M13.5 2.1l-.8.8M13.5 8.3l-.8-.8M7.9 2.1l.8.8" />
          </g>
          <circle cx="5.1" cy="9.3" r="2.3" fill="currentColor" />
          <circle cx="8.4" cy="10" r="1.65" fill="currentColor" />
          <rect x="2.9" y="10.1" width="7.3" height="3.1" rx="1.55" fill="currentColor" />
        </>
      ) : null}

      {tone === "mixed" ? (
        <>
          <circle cx="5.6" cy="7.4" r="2.6" fill="currentColor" />
          <circle cx="9.5" cy="8.3" r="1.85" fill="currentColor" />
          <rect x="3" y="8.4" width="8" height="3.4" rx="1.7" fill="currentColor" />
        </>
      ) : null}

      {tone === "wet" ? (
        <>
          <circle cx="5.4" cy="7" r="2.4" fill="currentColor" />
          <circle cx="8.8" cy="7.7" r="1.75" fill="currentColor" />
          <rect x="3" y="7.8" width="7.6" height="3.2" rx="1.6" fill="currentColor" />
          <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M6 12.3 5.4 14.1M9.5 12.3 8.9 14.1" />
          </g>
        </>
      ) : null}
    </svg>
  );
}
