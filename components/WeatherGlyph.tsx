import type { Tone } from "@/lib/comfort";

/**
 * The four sky grades (and the winter warning) as drawn icons.
 *
 * They have to be told apart at a glance inside a 30–34 px square on a phone, so
 * each one is a different silhouette rather than a different detail:
 *
 *   ☀️ ideal  a full sun — a disc with eight thick rays
 *   🌤️ clear  a sun up in the corner with a cloud in front of it
 *   ⛅ mixed   one cloud, nothing else
 *   🌧️ wet    a cloud with three bold diagonal rain strokes
 *   ❄️ cold   a six-spoke snowflake
 *
 * Strokes are 2.0–2.4 on a 20-unit grid (≈2 px at 18 px), filled shapes carry the
 * mass, and every icon is drawn in `currentColor` on its grade colour: the ink
 * pairs in lib/comfort.ts all clear 7:1 contrast, so the shape reads even in
 * sunlight, not just the colour.
 */
export type GlyphTone = Tone | "cold";

export function WeatherGlyph({ tone, size = 18 }: { tone: GlyphTone; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      focusable="false"
      shapeRendering="geometricPrecision"
    >
      {tone === "ideal" ? (
        <>
          <circle cx="10" cy="10" r="4.4" fill="currentColor" />
          <g stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M10 1.5v2.4M10 16.1v2.4M1.5 10h2.4M16.1 10h2.4" />
            <path d="M4 4l1.7 1.7M14.3 14.3L16 16M16 4l-1.7 1.7M5.7 14.3L4 16" />
          </g>
        </>
      ) : null}

      {tone === "clear" ? (
        <>
          <circle cx="13.1" cy="5.5" r="3.3" fill="currentColor" />
          <g stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
            <path d="M13.1 1v1.5M18.1 5.5h-1.5M16.5 2.1l-1.1 1.1M16.5 8.9l-1.1-1.1M9.7 2.1l1.1 1.1" />
          </g>
          <circle cx="6.1" cy="11.8" r="3.3" fill="currentColor" />
          <circle cx="10.2" cy="12.6" r="2.4" fill="currentColor" />
          <rect x="2.4" y="12.5" width="10.5" height="4.6" rx="2.3" fill="currentColor" />
        </>
      ) : null}

      {tone === "mixed" ? (
        <>
          <circle cx="6.1" cy="8.3" r="3.9" fill="currentColor" />
          <circle cx="11.6" cy="9.4" r="3" fill="currentColor" />
          <rect x="1.8" y="9.2" width="12.6" height="5.1" rx="2.55" fill="currentColor" />
        </>
      ) : null}

      {tone === "wet" ? (
        <>
          <circle cx="5.9" cy="6.7" r="3.3" fill="currentColor" />
          <circle cx="10.1" cy="7.5" r="2.5" fill="currentColor" />
          <rect x="2.3" y="7.4" width="11" height="4.4" rx="2.2" fill="currentColor" />
          <g stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M5.7 12.8 4.2 17M9.1 12.8 7.6 17M12.5 12.8 11 17" />
          </g>
        </>
      ) : null}

      {tone === "cold" ? (
        <g stroke="currentColor" strokeWidth="2.1" strokeLinecap="round">
          <path d="M10 1.8v16.4M3 5.9l14 8.2M17 5.9 3 14.1" />
          <path d="M10 4.6l1.6 1.6M10 4.6 8.4 6.2M10 15.4l1.6-1.6M10 15.4l-1.6-1.6" />
        </g>
      ) : null}
    </svg>
  );
}
