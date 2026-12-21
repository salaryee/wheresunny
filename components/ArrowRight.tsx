/**
 * A single-colour right arrow for links that used to end in a literal `→`.
 *
 * The glyph U+2192 is not in Inter, so on an English page the browser fell through
 * the font stack to Pretendard and downloaded its 2,057 KB file for one character
 * (measured on `/` and `/city/*`, 2026-12-21). An inline SVG paints in `currentColor`
 * with the rest of the line and never asks for a font file.
 */
export function ArrowRight({ size = 12, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M5 12h13M13 6.5 18.5 12 13 17.5"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
