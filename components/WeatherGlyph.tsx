import type { Tone } from "@/lib/comfort";

/**
 * The four sky grades (and the winter warning) as drawn icons.
 *
 * They have to be told apart at a glance inside a 30–34 px square on a phone, so
 * each one is a different silhouette *and* a different colour rather than a
 * different detail:
 *
 *   ☀️ ideal  a full amber sun — a disc with eight thick rays
 *   🌤️ clear  a large amber sun in the corner with a slate cloud in front of it
 *   ⛅ mixed   one slate cloud, nothing else
 *   🌧️ wet    a slate cloud with three thick blue diagonal rain strokes
 *   ❄️ cold   a blue six-spoke snowflake
 *
 * Two variants:
 *   "color" (default) — the standalone icon used in lists, rows and week cards:
 *        sun amber (#D97706, 3.1:1 on white), cloud slate #475569, rain blue
 *        #2563EB, snow #2563EB. Colour carries the meaning before the shape does.
 *   "ink" — the 52-week grid, where the cell background already carries the grade
 *        colour; there the icon is drawn in `currentColor` with the dark ink pairs
 *        from lib/comfort.ts (all 7:1 on their cell colour).
 */
export type GlyphTone = Tone | "cold";

const PALETTE: Record<GlyphTone, { sun: string; cloud: string; rain: string }> = {
  ideal: { sun: "#D97706", cloud: "#D97706", rain: "#D97706" },
  clear: { sun: "#D97706", cloud: "#475569", rain: "#D97706" },
  mixed: { sun: "#475569", cloud: "#475569", rain: "#475569" },
  wet: { sun: "#475569", cloud: "#475569", rain: "#2563EB" },
  cold: { sun: "#2563EB", cloud: "#2563EB", rain: "#2563EB" },
};

export function WeatherGlyph({
  tone,
  size = 18,
  variant = "color",
}: {
  tone: GlyphTone;
  size?: number;
  variant?: "color" | "ink";
}) {
  const palette = PALETTE[tone];
  const sun = variant === "ink" ? "currentColor" : palette.sun;
  const cloud = variant === "ink" ? "currentColor" : palette.cloud;
  const rain = variant === "ink" ? "currentColor" : palette.rain;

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
          <circle cx="10" cy="10" r="4.5" fill={sun} />
          <g stroke={sun} strokeWidth="2.3" strokeLinecap="round">
            <path d="M10 1.3v2.5M10 16.2v2.5M1.3 10h2.5M16.2 10h2.5" />
            <path d="M3.9 3.9l1.8 1.8M14.3 14.3l1.8 1.8M16.1 3.9l-1.8 1.8M5.7 14.3l-1.8 1.8" />
          </g>
        </>
      ) : null}

      {tone === "clear" ? (
        <>
          {/* the sun is deliberately large: at 18 px the "partly" reading must survive */}
          <circle cx="13.2" cy="5.9" r="3.8" fill={sun} />
          <g stroke={sun} strokeWidth="2" strokeLinecap="round">
            <path d="M13.2 0.8v1.6M18.4 5.9h-1.6M17 2.1l-1.2 1.2M17 9.7l-1.2-1.2M9.4 2.1l1.2 1.2" />
          </g>
          <circle cx="6" cy="11.6" r="3.4" fill={cloud} />
          <circle cx="10.4" cy="12.5" r="2.6" fill={cloud} />
          <rect x="1.9" y="12.3" width="11.4" height="4.9" rx="2.45" fill={cloud} />
        </>
      ) : null}

      {tone === "mixed" ? (
        <>
          <circle cx="6" cy="8" r="4" fill={cloud} />
          <circle cx="11.9" cy="9.1" r="3.1" fill={cloud} />
          <rect x="1.5" y="8.9" width="13.4" height="5.4" rx="2.7" fill={cloud} />
        </>
      ) : null}

      {tone === "wet" ? (
        <>
          <circle cx="5.9" cy="6.2" r="3.4" fill={cloud} />
          <circle cx="10.6" cy="7.1" r="2.7" fill={cloud} />
          <rect x="1.9" y="6.9" width="12.2" height="4.7" rx="2.35" fill={cloud} />
          <g stroke={rain} strokeWidth="2.6" strokeLinecap="round">
            <path d="M5.6 12.3 3.9 17.1M9.5 12.3 7.8 17.1M13.4 12.3 11.7 17.1" />
          </g>
        </>
      ) : null}

      {tone === "cold" ? (
        <g stroke={rain} strokeWidth="2.3" strokeLinecap="round">
          <path d="M10 1.6v16.8M2.7 5.8l14.6 8.4M17.3 5.8 2.7 14.2" />
          <path d="M10 4.4l1.8 1.8M10 4.4 8.2 6.2M10 15.6l1.8-1.8M10 15.6l-1.8-1.8" />
        </g>
      ) : null}
    </svg>
  );
}
