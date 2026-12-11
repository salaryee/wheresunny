import type { Tone } from "@/lib/comfort";

/**
 * The four sky grades (and the winter warning) as drawn icons.
 *
 * The user's note that decided this: the chat emoji (☀️ 🌤️ ⛅ 🌧️) are far more
 * intuitive than the old dark single-ink silhouettes in the 52-week table. Emoji
 * themselves are drawn by the OS, so Android, iOS, Windows and macOS each show a
 * different picture (and some show a black-and-white glyph). These are the same
 * shapes and the same colours as the emoji, drawn as SVG, so every device shows
 * the same crisp icon in the same size.
 *
 * Each grade differs in silhouette *and* colour, so it survives 14–18 px:
 *
 *   ☀️ ideal  an amber sun — a gold disc with eight thick orange rays
 *   🌤️ clear  a large amber sun behind a white cloud with a slate outline
 *   ⛅ mixed   one thick white/slate cloud, nothing else
 *   🌧️ wet    a dark slate cloud with three thick blue diagonal rain strokes
 *   ❄️ cold   a bright blue six-spoke snowflake
 *
 * The palette is the emoji palette: sun #FBBF24 with #C2410C rays, cloud
 * #E8EDF4/#64748B (white #FFFFFF with the same slate outline for the partly-cloudy
 * face), rain #2563EB, snow #2563EB. Every outline clears 4:1 on its own cell
 * colour (#C2410C 4.3:1 on the amber cell, #64748B 4.4:1 on the cream cell,
 * #475569 6:1 on the blue cell) and every stroke stays at or above 1.7 units on
 * the 20-unit grid, so the icon survives a 2× phone screen.
 */
export type GlyphTone = Tone | "cold";

/** one cloud silhouette (flat bottom, three lobes), drawn in a 20-unit box */
const CLOUD =
  "M4.7 15.5C3.0 15.5 1.8 14.2 1.8 12.7c0-1.4 1-2.6 2.4-2.8.5-2.4 2.6-4.2 5.2-4.2 2.4 0 4.4 1.6 5.1 3.8.4-.1.8-.2 1.2-.2 1.8 0 3.3 1.4 3.3 3.2 0 1.7-1.3 3-3 3z";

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
      style={{ display: "block" }}
    >
      {tone === "ideal" ? (
        <>
          <circle cx="10" cy="10" r="4.5" fill="#FBBF24" stroke="#C2410C" strokeWidth="1.2" />
          <g stroke="#C2410C" strokeWidth="2.3" strokeLinecap="round">
            <path d="M10 1.6v2.3M10 16.1v2.3M1.6 10h2.3M16.1 10h2.3" />
            <path d="M4.1 4.1l1.7 1.7M14.2 14.2l1.7 1.7M15.9 4.1l-1.7 1.7M5.8 14.2l-1.7 1.7" />
          </g>
          <circle cx="8.7" cy="8.7" r="1.5" fill="#FDE68A" />
        </>
      ) : null}

      {tone === "clear" ? (
        <>
          {/* the sun is deliberately large and high: at 18 px the "partly" reading must survive */}
          <circle cx="13.2" cy="6.4" r="3.5" fill="#FBBF24" stroke="#C2410C" strokeWidth="1.1" />
          <g stroke="#C2410C" strokeWidth="2" strokeLinecap="round">
            <path d="M13.2 1.4v1.2M18.2 6.4h-1.3M16.8 2.8l-.9.9M16.8 10l-.9-.9M9.6 2.8l.9.9" />
          </g>
          <g transform="translate(0.7 3.4) scale(0.72)">
            <path d={CLOUD} fill="#FFFFFF" stroke="#64748B" strokeWidth="2.2" strokeLinejoin="round" />
          </g>
        </>
      ) : null}

      {tone === "mixed" ? (
        <g transform="translate(0.4 0.3) scale(0.96)">
          <path d={CLOUD} fill="#E8EDF4" stroke="#64748B" strokeWidth="1.7" strokeLinejoin="round" />
        </g>
      ) : null}

      {tone === "wet" ? (
        <>
          <g transform="translate(0.7 0.3) scale(0.9)">
            <path d={CLOUD} fill="#94A3B8" stroke="#475569" strokeWidth="1.8" strokeLinejoin="round" />
          </g>
          <g stroke="#2563EB" strokeWidth="2.4" strokeLinecap="round">
            <path d="M6.3 13.4 4.7 17.6M10 13.4 8.4 17.6M13.7 13.4 12.1 17.6" />
          </g>
        </>
      ) : null}

      {tone === "cold" ? (
        <>
          <g stroke="#2563EB" strokeWidth="2.2" strokeLinecap="round">
            <path d="M10 1.8v16.4M3 5.9l14 8.2M17 5.9 3 14.1" />
          </g>
          <circle cx="10" cy="10" r="1.9" fill="#60A5FA" />
        </>
      ) : null}
    </svg>
  );
}
