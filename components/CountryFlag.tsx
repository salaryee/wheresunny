import { flagSrc } from "@/lib/flags";

/**
 * The country's flag as a decoration next to its name.
 *
 * The picture is a 3:2 SVG file from our own origin (`public/flags/3x2`), never an emoji:
 * Windows and Linux have no flag glyph and would print the two-letter code in its place.
 * It carries no text of its own — the country name beside it, or the city name above it,
 * is what a screen reader reads — so it is hidden from the accessibility tree instead of
 * being announced twice.
 *
 * Size comes from the font (`1.23em × 0.82em`, see `.cf` in globals.css), so the same
 * component sits in a 12 px ticker and a 16.5 px card row without a number of its own;
 * `shrink-0` in a flex row and `align-[-1px]` in running text still apply as passed.
 */
export function CountryFlag({ cc, className }: { cc: string; className?: string }) {
  const src = flagSrc(cc);
  if (!src) return null;
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={24}
      height={16}
      decoding="async"
      className={className ? `cf ${className}` : "cf"}
    />
  );
}
